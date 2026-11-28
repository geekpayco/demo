import BN from 'bn.js';
import config from 'config';
import {
  type Account, connect, type ConnectConfig, keyStores, type Near, transactions, utils,
} from 'near-api-js';
import {
  type AccessKeyViewRaw, type AccountView, type FinalExecutionOutcome,
} from 'near-api-js/lib/providers/provider';
import { formatNearAmount, parseNearAmount } from 'near-api-js/lib/utils/format';
import path from 'path';

import { type ContractInvoice } from '../../controllers/invoice.controller';
import { type ProtocolAdapter } from '../protocol-adapter';

const nearSigner = config.get<string>('nearSigner');
const nearDropper = config.get<string>('nearDropper');
const nearContract = config.get<string>('nearContract');
const credentialsPath: string = path.join('', '.near-credentials');
const keyStore = new keyStores.UnencryptedFileSystemKeyStore(credentialsPath);

const configNear: ConnectConfig = {
  keyStore,
  networkId: config.get<string>('nearNetwork'),
  nodeUrl: config.get<string>('nearNodeUrl'),
  headers: {},
};

let connection: Near | undefined;

const gasLimit = '300000000000000';

const getConnection = async () => {
  if (!connection) {
    connection = await connect(configNear);
  }

  return connection;
};

export const registerUser = async (account_id: string, is_contractor: boolean) => {
  const near = await getConnection();
  const account: Account = await near.account(nearSigner);

  return account.functionCall({
    contractId: nearContract,
    methodName: 'register_user',
    args: { account_id, is_contractor },
    gas: new BN(gasLimit),
  });
};

export const createInvoice = async (invoice: ContractInvoice) => {
  const near = await getConnection();
  const account: Account = await near.account(nearSigner);

  return account.functionCall({
    contractId: nearContract,
    methodName: 'create_invoice',
    args: { ...invoice },
    gas: new BN(gasLimit),
  });
};

export const approveForWithdraw = async (invoice_id: number[]) => {
  const near = await getConnection();
  const account: Account = await near.account(nearSigner);

  return account.functionCall({
    contractId: nearContract,
    methodName: 'approve_invoice_to_withdraw',
    args: { invoice_id },
    gas: new BN(gasLimit),
  });
};

// One fungible-token transfer signed by the configured account (the intents treasury for
// withdrawals), signed WITHOUT broadcasting. NEP-141 requires exactly 1 yoctoNEAR attached;
// the token contract id is the receiver of the call, the recipient goes in the args.
// Signing is split from broadcasting so the caller can persist the signed bytes first: the
// nonce inside them is fixed, and the chain executes a given nonce at most once - so however
// many times these bytes are re-broadcast, the transfer happens once. Re-signing on a retry
// would take a fresh nonce and is exactly what could double-send.
export const signFtTransfer = async (params: {
  signerAccountId: string;
  tokenContractId: string;
  receiverId: string;
  amount: string;
  nonceFloor?: string;
}): Promise<{ txHash: string; signedTx: string }> => {
  const { signerAccountId, tokenContractId, receiverId, amount, nonceFloor } = params;
  const near = await getConnection();
  const { provider, signer, networkId } = near.connection;

  const publicKey = await signer.getPublicKey(signerAccountId, networkId);
  if (!publicKey) {
    throw new Error(`No key for ${signerAccountId} (network ${networkId}) in the keystore - cannot sign treasury transfers`);
  }

  const accessKey = await provider.query<AccessKeyViewRaw>({
    request_type: 'view_access_key',
    finality: 'optimistic',
    account_id: signerAccountId,
    public_key: publicKey.toString(),
  });

  // The on-chain nonce lags behind any signed-but-not-yet-landed transfer, so the caller
  // passes the highest nonce it has already handed out (nonceFloor) - signing below it would
  // let a later transfer consume an earlier one's nonce and orphan its persisted bytes.
  const chainNonce = new BN(accessKey.nonce);
  const floor = nonceFloor ? BN.max(chainNonce, new BN(nonceFloor)) : chainNonce;

  // Anchored to a FINAL block: an optimistic head can be orphaned, which would permanently
  // invalidate bytes this design refuses to re-sign.
  const block = await provider.block({ finality: 'final' });

  const transaction = transactions.createTransaction(
    signerAccountId,
    publicKey,
    tokenContractId,
    floor.add(new BN(1)),
    [transactions.functionCall(
      'ft_transfer',
      { receiver_id: receiverId, amount },
      new BN(gasLimit),
      new BN(1),
    )],
    utils.serialize.base_decode(block.header.hash),
  );
  const [hash, signedTx] = await transactions.signTransaction(transaction, signer, signerAccountId, networkId);

  return {
    txHash: utils.serialize.base_encode(hash),
    signedTx: Buffer.from(signedTx.encode()).toString('base64'),
  };
};

// The nonce inside previously persisted signed bytes - what submitTreasuryDeposit feeds back
// as the nonceFloor of the next send.
export const decodeSignedTxNonce = (signedTxBase64: string): string =>
  transactions.SignedTransaction.decode(Buffer.from(signedTxBase64, 'base64')).transaction.nonce.toString();

// Broadcast previously signed transaction bytes (broadcast_tx_commit - blocks until executed).
// Safe to call repeatedly with the same bytes; see signFtTransfer.
export const broadcastSignedTx = async (signedTxBase64: string): Promise<FinalExecutionOutcome> => {
  const near = await getConnection();
  const signedTx = transactions.SignedTransaction.decode(Buffer.from(signedTxBase64, 'base64'));

  return near.connection.provider.sendTransaction(signedTx);
};

// The chain's answer on a broadcast whose outcome was lost (RPC timeout, crash): the outcome
// if the transaction executed, null only when the node DEFINITIVELY does not know the hash.
// Anything ambiguous throws - mainnet's tx endpoint blocks waiting for an unknown hash and
// times out rather than answering UNKNOWN_TRANSACTION, and a timeout is not proof the funds
// did not move. Each caller decides whether ambiguity is tolerable (re-broadcasting the same
// bytes is; releasing the payout gate is not).
export const getTxStatus = async (
  txHash: string,
  signerAccountId: string,
): Promise<FinalExecutionOutcome | null> => {
  const near = await getConnection();

  try {
    return await near.connection.provider.txStatus(txHash, signerAccountId);
  } catch (error) {
    const type = (error as { type?: string }).type ?? '';
    if (/UnknownTransaction|UNKNOWN_TRANSACTION/i.test(type) || /doesn't exist/i.test(String(error))) {
      return null;
    }

    throw error;
  }
};

// The transaction and its receipt chain succeeded - for a plain ft_transfer that means the
// funds actually moved. (FinalExecutionStatus only follows the SuccessReceiptId chain, so
// this is NOT sufficient for ft_transfer_call-style cross-contract flows.)
export const isTxSuccess = (outcome: FinalExecutionOutcome): boolean =>
  typeof outcome.status === 'object' && 'SuccessValue' in outcome.status;

// Storage-register a receiver on a NEP-141 token, signed by the given account. Used by the
// intents withdrawal so the treasury registers the 1Click deposit address itself, rather
// than relying on the escrow dropper account.
export const ftStorageDeposit = async (
  signerAccountId: string,
  tokenContractId: string,
  accountId: string,
) => {
  const near = await getConnection();
  const account: Account = await near.account(signerAccountId);

  return account.functionCall({
    contractId: tokenContractId,
    methodName: 'storage_deposit',
    args: { account_id: accountId },
    gas: new BN(gasLimit),
    attachedDeposit: new BN(parseNearAmount('0.0125')!),
  });
};

export const sendNearDrop = async (receiverId: string) => {
  const near = await getConnection();
  const account: Account = await near.account(nearDropper);

  try {
    const result = await account.sendMoney(receiverId, new BN(parseNearAmount('0.1')!));

    console.log('[near.sendNear.result]', result);

    return result;
  } catch (error) {
    console.log('[near.sendNear.error]', error);

    return null;
  }
};

export const sendStorageDeposit = async (account_id: string, receiverId: string) => {
  const near = await getConnection();
  const account: Account = await near.account(nearDropper);

  console.log('[near.sendStorageDeposit.account_id]', account_id);

  const result = await account.functionCall({
    contractId: receiverId,
    methodName: 'storage_deposit',
    args: { account_id },
    gas: new BN(gasLimit),
    attachedDeposit: new BN(parseNearAmount('0.0125')!),
  });

  console.log('[near.sendStorageDeposit.result]', result);

  return result;
};

export const isAccountValid = async (accountId: string) => {
  const near = await getConnection();

  try {
    const result = await near.connection.provider.query<AccountView>({
      request_type: 'view_account',
      finality: 'final',
      account_id: accountId,
    });
    const amount = parseFloat(formatNearAmount(result.amount));

    console.log('[near.view.result]', result);
    console.log('[near.view.result.amount]', amount.toFixed(3));

    return amount >= 0.0000000001;
  } catch (error) {
    console.error('[near.view.error]', error);

    return false;
  }
};

export const getViewFunctionResult = async (methodName: string, accountId: string, contractId: string) => {
  const near = await getConnection();

  try {
    const account = await near.account(accountId);

    const result = await account.viewFunctionV2({
      contractId,
      methodName,
      args: {
        account_id: accountId,
      },
    });

    console.log(`[near.view.${methodName}.result]`, result);

    return result;
  } catch (error) {
    console.error(`[near.view.${methodName}.error]`, error);

    return 0;
  }
};

const adapter: ProtocolAdapter = { createInvoice, registerUser, approveForWithdraw };

export default adapter;
