import { faker } from '@faker-js/faker';
import { HDNodeWallet, Wallet } from 'ethers';
import { setupTestServer, appMock } from '../utils/setupTestServer';
import { AppDataSource } from '../../src/utils/data-source';
import Invoice from '../../src/entities/invoice.entity';
import NearIntent from '../../src/entities/near-intent.entity';
import WalletEntity from '../../src/entities/wallet.entity';
import type User from '../../src/entities/user.entity';
import {
  InvoicePaymentMethodEnumType,
  InvoiceStatus,
  NearIntentPurposeEnumType,
  NearIntentStatusEnumType,
  ProtocolEnumType,
  RoleEnumType,
  WalletAccountBalanceToken,
} from '../../src/entities/model.entity';
import { createRoleUser } from '../../src/services/user.service';
import { signJwt } from '../../src/utils/jwt';

// Only the two mainnet-only 1Click calls are stubbed - the treasury quote and the deposit
// transfer never reach the network in a test. Signature verification, the DB writes, the
// in-flight/settled guards, and the void transition all run for real, so this drives the whole
// refund path end to end without moving money or holding a treasury key.
const mockDepositAddress = 'refund-e2e-deposit-address';
jest.mock('../../src/services/near-intents.service', () => {
  const actual = jest.requireActual('../../src/services/near-intents.service');

  return {
    ...actual,
    requestTreasuryPayoutQuote: jest.fn(async () => ({
      timestamp: new Date().toISOString(),
      signature: 'mock-1click-signature',
      quoteRequest: {
        originAsset: 'nep141:usdc.treasury.near',
        destinationAsset: 'nep141:usdc.mock.near',
      },
      quote: {
        depositAddress: mockDepositAddress,
        amountIn: '150750000',
        amountInFormatted: '150.75',
        amountInUsd: '150.75',
        minAmountIn: '150750000',
        amountOut: '150750000',
        amountOutFormatted: '150.75',
        amountOutUsd: '150.75',
        minAmountOut: '150750000',
        timeEstimate: 20,
        deadline: new Date(Date.now() + 30 * 60_000).toISOString(),
      },
    })),
    submitTreasuryDeposit: jest.fn(async () => undefined),
  };
});

// Kept real by the mock above (spread of requireActual) - drives the settlement side.
import { applyIntentStatusEffects } from '../../src/services/near-intents.service';

setupTestServer();

const DOMAIN = { name: 'GeekPay Withdrawal', version: '1' };
const TYPES = {
  Withdrawal: [
    { name: 'invoiceId', type: 'string' },
    { name: 'destinationAsset', type: 'string' },
    { name: 'recipient', type: 'string' },
    { name: 'deadline', type: 'uint256' },
  ],
};
const DESTINATION_ASSET = 'nep141:usdc.mock.near';
const RECIPIENT = 'root.near';

let sender: User;
let receiver: User;
let signer: HDNodeWallet;
let accessToken: string;

beforeAll(async () => {
  signer = Wallet.createRandom();
  sender = await createRoleUser({
    name: 'Sender', surname: 'Co', role: RoleEnumType.COMPANY,
    email: faker.internet.email().toLowerCase(), password: 'password1',
  });
  receiver = await createRoleUser({
    name: 'Receiver', surname: 'Co', role: RoleEnumType.CONTRACTOR,
    email: faker.internet.email().toLowerCase(), password: 'password1',
  });
  // The customer's EVM wallet the refund must be signed by.
  await AppDataSource.manager.save(AppDataSource.manager.create(WalletEntity, {
    name: 'signer', account: signer.address, protocol: ProtocolEnumType.ETH, isActive: true, user: sender,
  }));
  accessToken = signJwt({ sub: sender.id }, 'accessTokenPrivateKey', { expiresIn: '15m' });
});

const seedPaidInvoice = (): Promise<Invoice> =>
  AppDataSource.manager.save(AppDataSource.manager.create(Invoice, {
    status: InvoiceStatus.PAID,
    token: WalletAccountBalanceToken.USD_NEAR,
    payment_method: InvoicePaymentMethodEnumType.NEAR_INTENTS,
    comment: 'e2e refund',
    invoice_id: Math.floor(Math.random() * 1e9),
    total_amount: 150.75,
    sender,
    receiver,
  }));

const signRefund = (invoiceId: string, deadline: number): Promise<string> =>
  signer.signTypedData(DOMAIN, TYPES, {
    invoiceId, destinationAsset: DESTINATION_ASSET, recipient: RECIPIENT, deadline,
  });

const postRefund = (body: Record<string, unknown>) =>
  appMock.post('/api/invoice/intents/quote')
    .set('Authorization', `Bearer ${accessToken}`)
    .send(body);

describe('invoice cancellation - signed refund e2e (1Click mocked)', () => {
  afterEach(async () => {
    await AppDataSource.query('DELETE FROM near_intents');
    await AppDataSource.query('DELETE FROM invoices');
  });

  test('a signed refund creates a REFUND intent, and settling it voids the invoice', async () => {
    const invoice = await seedPaidInvoice();
    const deadline = Date.now() + 5 * 60_000;
    const signature = await signRefund(invoice.id, deadline);

    const res = await postRefund({
      type: 'REFUND', id: invoice.id, destinationAsset: DESTINATION_ASSET, recipient: RECIPIENT, deadline, signature,
    }).expect(200);
    expect(res.body.intent).toBeTruthy();

    const intent = await AppDataSource.manager.findOneOrFail(NearIntent, {
      where: { deposit_address: mockDepositAddress }, relations: { withdrawalInvoice: true, user: true },
    });
    expect(intent.purpose).toBe(NearIntentPurposeEnumType.REFUND);

    // 1Click reports SUCCESS -> the real applyIntentStatusEffects voids the paid invoice.
    intent.status = NearIntentStatusEnumType.SUCCESS;
    await AppDataSource.manager.save(intent);
    await applyIntentStatusEffects(intent);

    const after = await AppDataSource.manager.findOneByOrFail(Invoice, { id: invoice.id });
    expect(after.status).toBe(InvoiceStatus.REFUND);
  });

  test('an unsigned refund is rejected (403) and creates no intent', async () => {
    const invoice = await seedPaidInvoice();
    const deadline = Date.now() + 5 * 60_000;

    await postRefund({
      type: 'REFUND', id: invoice.id, destinationAsset: DESTINATION_ASSET, recipient: RECIPIENT, deadline,
    }).expect(403);

    const count = await AppDataSource.manager.count(NearIntent, { where: { withdrawalInvoice: { id: invoice.id } } });
    expect(count).toBe(0);
  });

  test('a signed refund is blocked (409) while a withdrawal is in flight', async () => {
    const invoice = await seedPaidInvoice();
    await AppDataSource.manager.save(AppDataSource.manager.create(NearIntent, {
      deposit_address: `wd-${Date.now()}`,
      origin_asset: 'nep141:usdc', destination_asset: 'nep141:usdc',
      amount_in: '150750000', amount_out: '150750000',
      status: NearIntentStatusEnumType.PENDING_DEPOSIT,
      purpose: NearIntentPurposeEnumType.WITHDRAWAL,
      deadline: new Date(Date.now() + 30 * 60_000),
      withdrawalInvoice: invoice, user: receiver,
    }));
    const deadline = Date.now() + 5 * 60_000;
    const signature = await signRefund(invoice.id, deadline);

    await postRefund({
      type: 'REFUND', id: invoice.id, destinationAsset: DESTINATION_ASSET, recipient: RECIPIENT, deadline, signature,
    }).expect(409);
  });
});

describe('duplicate withdrawal - two submissions in parallel', () => {
  afterEach(async () => {
    await AppDataSource.query('DELETE FROM near_intents');
    await AppDataSource.query('DELETE FROM invoices');
    await AppDataSource.query(`DELETE FROM wallets WHERE name = 'wd-parallel-signer'`);
  });

  // The contractor (receiver) withdraws. Fire two identical, correctly-signed withdrawal
  // requests for the same paid invoice AT THE SAME TIME: both pass the app-level in-flight
  // check (neither intent exists yet), so the partial-unique index is the backstop that must
  // let exactly one through - never two treasury payouts for one invoice.
  test('two parallel withdrawals for one invoice create exactly one intent', async () => {
    const invoice = await seedPaidInvoice();
    const wdSigner = Wallet.createRandom();
    await AppDataSource.manager.save(AppDataSource.manager.create(WalletEntity, {
      name: 'wd-parallel-signer', account: wdSigner.address, protocol: ProtocolEnumType.ETH, isActive: true, user: receiver,
    }));
    const receiverToken = signJwt({ sub: receiver.id }, 'accessTokenPrivateKey', { expiresIn: '15m' });
    const deadline = Date.now() + 5 * 60_000;
    const signature = await wdSigner.signTypedData(DOMAIN, TYPES, {
      invoiceId: invoice.id, destinationAsset: DESTINATION_ASSET, recipient: RECIPIENT, deadline,
    });
    const body = {
      type: 'WITHDRAWAL', id: invoice.id, destinationAsset: DESTINATION_ASSET, recipient: RECIPIENT, deadline, signature,
    };
    const fire = () => appMock.post('/api/invoice/intents/quote')
      .set('Authorization', `Bearer ${receiverToken}`).send(body);

    const results = await Promise.all([fire(), fire()]);
    const statuses = results.map(r => r.status).sort();

    // Exactly one is admitted; the other gets a clean 409 - whether it lost at the app-level
    // in-flight guard or at the partial-unique index (both mapped to 409), never a 500.
    expect(statuses).toEqual([200, 409]);

    // The invariant that matters: exactly one payout intent exists for the invoice.
    const count = await AppDataSource.manager.count(NearIntent, {
      where: { withdrawalInvoice: { id: invoice.id }, purpose: NearIntentPurposeEnumType.WITHDRAWAL },
    });
    expect(count).toBe(1);
  });
});
