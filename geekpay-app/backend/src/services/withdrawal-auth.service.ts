import config from 'config';
import { createHash } from 'crypto';
import {
  concat,
  encodeBase58,
  getBytes,
  keccak256,
  recoverAddress,
  toUtf8Bytes,
  verifyTypedData,
  type TypedDataDomain,
  type TypedDataField,
} from 'ethers';
import { connect, keyStores, utils, type ConnectConfig } from 'near-api-js';
import { type AccessKeyList } from 'near-api-js/lib/providers/provider';
import { In } from 'typeorm';

import { AppDataSource } from '../utils/data-source';
import { ProtocolEnumType, WithdrawalSignatureType } from '../entities/model.entity';
import Wallet from '../entities/wallet.entity';

// Every payout destination is authorized solely by these checks, so a verification bug here
// is a treasury drain vector - treat any change in this file as money-moving code. The EVM
// path is proven against a real wallet; NEP-413 and TronLink verify against their published
// specs, validated with real-key signatures but not yet a production-wallet round trip.

const SIGNATURE_TTL_MS = 10 * 60_000;

// What the contractor signs, in every scheme: the invoice binds the amount (the backend always
// pays the invoice's own total), the destination and recipient bind where it goes, the deadline
// bounds replay. EVM signs it as EIP-712 typed data; NEAR and TRON sign the string form below.
type WithdrawalMessageFields = {
  invoiceId: string;
  destinationAsset: string;
  recipient: string;
  deadline: number;
};

// EVM (EIP-712). No chainId in the domain on purpose: the same key signs on any network, and
// the destination chain is part of the message, not the domain.
const WITHDRAWAL_DOMAIN: TypedDataDomain = { name: 'GeekPay Withdrawal', version: '1' };
const WITHDRAWAL_TYPES: Record<string, TypedDataField[]> = {
  Withdrawal: [
    { name: 'invoiceId', type: 'string' },
    { name: 'destinationAsset', type: 'string' },
    { name: 'recipient', type: 'string' },
    { name: 'deadline', type: 'uint256' },
  ],
};

// NEAR and TRON sign this exact string; the frontend must build it byte-for-byte the same.
export const buildWithdrawalMessage = (m: WithdrawalMessageFields): string =>
  [
    'GeekPay withdrawal',
    `invoice: ${m.invoiceId}`,
    `asset: ${m.destinationAsset}`,
    `recipient: ${m.recipient}`,
    `deadline: ${m.deadline}`,
  ].join('\n');

// NEP-413 constants: the app identifier the wallet shows and signs over (the frontend must sign
// the same value), and the spec tag. The recipient is config'd so it tracks the deployed domain.
const NEP413_RECIPIENT = config.get<string>('nearIntentsSignatureRecipient');
const NEP413_TAG = 2_147_484_061; // 2^31 + 413

const EVM_PROTOCOLS = [ProtocolEnumType.ETH, ProtocolEnumType.BSC, ProtocolEnumType.POLYGON];

const findWallets = async (userId: string, protocols: ProtocolEnumType[]): Promise<Wallet[]> =>
  AppDataSource.manager.find(Wallet, {
    where: { user: { id: userId }, protocol: In(protocols), isActive: true },
  });

const isDeadlineFresh = (deadline: number): boolean =>
  Number.isFinite(deadline)
  && deadline >= Date.now()
  && deadline <= Date.now() + SIGNATURE_TTL_MS;

// ---- EVM ------------------------------------------------------------------------------------

const verifyEvm = async (
  userId: string,
  message: WithdrawalMessageFields,
  signature: string,
): Promise<boolean> => {
  let recovered: string;
  try {
    recovered = verifyTypedData(WITHDRAWAL_DOMAIN, WITHDRAWAL_TYPES, message, signature);
  } catch {
    return false;
  }

  const wallets = await findWallets(userId, EVM_PROTOCOLS);

  return wallets.some(w => w.account.toLowerCase() === recovered.toLowerCase());
};

// ---- NEAR (NEP-413) -------------------------------------------------------------------------

// Borsh string = u32 LE length prefix + utf8 bytes.
const borshString = (value: string): Buffer => {
  const bytes = Buffer.from(value, 'utf8');
  const len = Buffer.alloc(4);
  len.writeUInt32LE(bytes.length);

  return Buffer.concat([len, bytes]);
};

// Borsh-serialize the NEP-413 payload the wallet signed. The nonce is the 32 random bytes the
// frontend generated (base64), callbackUrl is omitted (Option::None -> single 0 byte).
const serializeNep413Payload = (message: string, nonceB64: string): Buffer => {
  const tag = Buffer.alloc(4);
  tag.writeUInt32LE(NEP413_TAG);
  const nonce = Buffer.from(nonceB64, 'base64');

  return Buffer.concat([
    tag,
    borshString(message),
    nonce,
    borshString(NEP413_RECIPIENT),
    Buffer.from([0]),
  ]);
};

// The signing key must be a FULL-ACCESS key on the registered NEAR account - otherwise anyone
// could sign with their own key and claim the victim's account. NEP-413 mandates a full-access
// key, so a limited function-call key must not authorize a payout even if it is on the account.
// Checked against the account's on-chain access keys on the configured network (caveat: the
// contractor's wallet must be on that same network).
const nearAccountControlsKey = async (accountId: string, publicKey: string): Promise<boolean> => {
  const configNear: ConnectConfig = {
    keyStore: new keyStores.InMemoryKeyStore(),
    networkId: config.get<string>('nearNetwork'),
    nodeUrl: config.get<string>('nearNodeUrl'),
    headers: {},
  };
  try {
    const near = await connect(configNear);
    const result = await near.connection.provider.query<AccessKeyList>({
      request_type: 'view_access_key_list',
      finality: 'final',
      account_id: accountId,
    });

    return result.keys.some(k => k.public_key === publicKey && k.access_key.permission === 'FullAccess');
  } catch {
    return false;
  }
};

const verifyNear = async (
  userId: string,
  message: WithdrawalMessageFields,
  proof: { signature: string; publicKey: string; nonce: string },
): Promise<boolean> => {
  if (!proof.publicKey || !proof.nonce) {
    return false;
  }

  const payload = serializeNep413Payload(buildWithdrawalMessage(message), proof.nonce);
  const hash = createHash('sha256').update(payload).digest();

  let signatureValid = false;
  try {
    signatureValid = utils.PublicKey.from(proof.publicKey).verify(hash, Buffer.from(proof.signature, 'base64'));
  } catch {
    return false;
  }

  if (!signatureValid) {
    return false;
  }

  const wallets = await findWallets(userId, [ProtocolEnumType.NEAR]);
  const registered = wallets.find(w => w.account.toLowerCase() === message.recipient.toLowerCase())
    ?? wallets[0];
  if (!registered) {
    return false;
  }

  return nearAccountControlsKey(registered.account, proof.publicKey);
};

// ---- TRON (TronLink) ------------------------------------------------------------------------

// A TRON base58 address is base58check(0x41 || 20-byte keccak address). Convert the address the
// signature recovers to that form so it can be compared to the registered T... account.
const evmAddressToTronBase58 = (evmAddress: string): string => {
  const addr = concat(['0x41', evmAddress]); // 21 bytes: 0x41 prefix + 20-byte address
  const checksum = createHash('sha256')
    .update(createHash('sha256').update(Buffer.from(getBytes(addr))).digest())
    .digest()
    .subarray(0, 4);

  return encodeBase58(concat([addr, checksum]));
};

// TronLink signMessageV2 hashes with the "\x19TRON Signed Message:\n<len>" prefix (TIP-191),
// then signs secp256k1 - the same shape as personal_sign with TRON in place of Ethereum.
const verifyTron = async (
  userId: string,
  message: WithdrawalMessageFields,
  signature: string,
): Promise<boolean> => {
  const msgBytes = toUtf8Bytes(buildWithdrawalMessage(message));
  const digest = keccak256(concat([
    toUtf8Bytes('\x19TRON Signed Message:\n'),
    toUtf8Bytes(String(msgBytes.length)),
    msgBytes,
  ]));

  let tronAddress: string;
  try {
    tronAddress = evmAddressToTronBase58(recoverAddress(digest, signature));
  } catch {
    return false;
  }

  const wallets = await findWallets(userId, [ProtocolEnumType.TRON]);

  return wallets.some(w => w.account === tronAddress);
};

// ---- dispatcher -----------------------------------------------------------------------------

// Route by the explicit signature type, never by guessing from the signature shape.
export const verifyWithdrawalAuthorization = async (params: {
  userId: string;
  invoice: { id: string };
  destinationAsset: string;
  recipient: string;
  deadline: number;
  signatureType: WithdrawalSignatureType;
  signature: string;
  publicKey?: string;
  nonce?: string;
}): Promise<boolean> => {
  if (!isDeadlineFresh(params.deadline)) {
    return false;
  }

  const message: WithdrawalMessageFields = {
    invoiceId: params.invoice.id,
    destinationAsset: params.destinationAsset,
    recipient: params.recipient,
    deadline: params.deadline,
  };

  switch (params.signatureType) {
    case WithdrawalSignatureType.EVM:
      return verifyEvm(params.userId, message, params.signature);
    case WithdrawalSignatureType.NEAR:
      return verifyNear(params.userId, message, {
        signature: params.signature,
        publicKey: params.publicKey ?? '',
        nonce: params.nonce ?? '',
      });
    case WithdrawalSignatureType.TRON:
      return verifyTron(params.userId, message, params.signature);
    default:
      return false;
  }
};

// Any wallet the contractor can sign a withdrawal with, across every supported protocol.
export const findWithdrawalWallets = async (userId: string): Promise<Wallet[]> =>
  findWallets(userId, [...EVM_PROTOCOLS, ProtocolEnumType.NEAR, ProtocolEnumType.TRON]);
