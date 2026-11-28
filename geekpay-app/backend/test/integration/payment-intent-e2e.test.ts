import { faker } from '@faker-js/faker';
import { setupTestServer, appMock } from '../utils/setupTestServer';
import { AppDataSource } from '../../src/utils/data-source';
import Invoice from '../../src/entities/invoice.entity';
import NearIntent from '../../src/entities/near-intent.entity';
import NearIntentPaymentInvoice from '../../src/entities/near-intent-payment-invoice.entity';
import Team from '../../src/entities/team.entity';
import User from '../../src/entities/user.entity';
import {
  InvoicePaymentMethodEnumType,
  InvoiceStatus,
  NearIntentPurposeEnumType,
  NearIntentStatusEnumType,
  RoleEnumType,
  WalletAccountBalanceToken,
} from '../../src/entities/model.entity';
import { createRoleUser } from '../../src/services/user.service';
import { signJwt } from '../../src/utils/jwt';

// Only the 1Click quote (and the status sync it would trigger) are stubbed - the schema
// validation, team scoping, batch guards, the transactional intent + link writes, and the
// settle-marks-paid effect all run for real against the test database.
const mockDepositAddress = 'payment-e2e-deposit-address';
jest.mock('../../src/services/near-intents.service', () => {
  const actual = jest.requireActual('../../src/services/near-intents.service');

  return {
    ...actual,
    requestPaymentQuote: jest.fn(async () => ({
      timestamp: new Date().toISOString(),
      signature: 'mock-1click-signature',
      quoteRequest: {
        originAsset: 'nep141:usdc.origin.mock',
        destinationAsset: 'nep141:usdc.treasury.mock',
      },
      quote: {
        depositAddress: mockDepositAddress,
        amountIn: '26000000',
        amountInFormatted: '26',
        amountInUsd: '26',
        minAmountIn: '26000000',
        amountOut: '26000000',
        amountOutFormatted: '26',
        amountOutUsd: '26',
        minAmountOut: '26000000',
        timeEstimate: 20,
        deadline: new Date(Date.now() + 30 * 60_000).toISOString(),
      },
    })),
    syncIntentStatus: jest.fn(async (intent: NearIntent) => intent),
  };
});

// Kept real by the spread above.
import { applyIntentStatusEffects, requestPaymentQuote } from '../../src/services/near-intents.service';

setupTestServer();

let team: Team;
let payer: User;
let contractor: User;
let accessToken: string;

beforeAll(async () => {
  payer = await createRoleUser({
    name: 'Payer', surname: 'Co', role: RoleEnumType.COMPANY,
    email: faker.internet.email().toLowerCase(), password: 'password1',
  });
  team = await AppDataSource.manager.save(AppDataSource.manager.create(Team, {
    name: 'Bulk Co', address: '1 Test Street', representative: 'Bulk Rep', owner: payer,
  }));
  await AppDataSource.manager.save(User, { id: payer.id, team });
  contractor = await createRoleUser({
    name: 'Contractor', surname: 'Co', role: RoleEnumType.CONTRACTOR,
    email: faker.internet.email().toLowerCase(), password: 'password1',
  });
  accessToken = signJwt({ sub: payer.id }, 'accessTokenPrivateKey', { expiresIn: '15m' });
});

beforeEach(() => {
  (requestPaymentQuote as jest.Mock).mockClear();
});

const seedInvoice = (
  totalAmount: number,
  over: Partial<Invoice> = {},
): Promise<Invoice> => AppDataSource.manager.save(AppDataSource.manager.create(Invoice, {
  status: InvoiceStatus.READY_TO_PAY,
  token: WalletAccountBalanceToken.USD_NEAR,
  payment_method: InvoicePaymentMethodEnumType.NEAR_INTENTS,
  comment: 'payment e2e',
  invoice_id: Math.floor(Math.random() * 1e9),
  total_amount: totalAmount,
  sender: payer,
  receiver: contractor,
  team,
  ...over,
}));

const postQuote = (body: Record<string, unknown>) =>
  appMock.post('/api/invoice/intents/quote')
    .set('Authorization', `Bearer ${accessToken}`)
    .send(body);

describe('payment intent (one deposit, one or more invoices)', () => {
  afterEach(async () => {
    await AppDataSource.query('DELETE FROM near_intent_payment_invoices');
    await AppDataSource.query('DELETE FROM near_intents');
    await AppDataSource.query('DELETE FROM invoices');
  });

  test('a committed quote creates one intent linked to every invoice with its amount', async () => {
    const first = await seedInvoice(21);
    const second = await seedInvoice(5);

    const res = await postQuote({
      type: 'PAYMENT', ids: [first.id, second.id], originAsset: 'nep141:usdc.origin.mock', refundTo: '0xpayer',
    }).expect(200);
    expect(res.body.intent).toBeTruthy();

    const quoteArgs = (requestPaymentQuote as jest.Mock).mock.calls[0][0];
    expect(quoteArgs.invoices).toHaveLength(2);

    const intent = await AppDataSource.manager.findOneOrFail(NearIntent, {
      where: { deposit_address: mockDepositAddress },
    });
    expect(intent.purpose).toBe(NearIntentPurposeEnumType.PAYMENT);
    expect(intent.withdrawalInvoice).toBeUndefined();

    const links = await AppDataSource.manager.find(NearIntentPaymentInvoice, {
      where: { intent: { id: intent.id } },
      relations: { invoice: true },
    });
    const amountByInvoice = Object.fromEntries(links.map(link => [link.invoice.id, Number(link.amount)]));
    expect(amountByInvoice).toEqual({ [first.id]: 21, [second.id]: 5 });
  });

  test('a single invoice pays through the same flow with one link', async () => {
    const only = await seedInvoice(21);

    await postQuote({
      type: 'PAYMENT', ids: [only.id], originAsset: 'nep141:usdc.origin.mock', refundTo: '0xpayer',
    }).expect(200);

    const links = await AppDataSource.manager.find(NearIntentPaymentInvoice, {
      where: { invoice: { id: only.id } },
    });
    expect(links).toHaveLength(1);
    expect(Number(links[0].amount)).toBe(21);
  });

  test('settling an intent marks every linked invoice paid', async () => {
    const first = await seedInvoice(21);
    const second = await seedInvoice(5);
    await postQuote({
      type: 'PAYMENT', ids: [first.id, second.id], originAsset: 'nep141:usdc.origin.mock', refundTo: '0xpayer',
    }).expect(200);

    const intent = await AppDataSource.manager.findOneOrFail(NearIntent, {
      where: { deposit_address: mockDepositAddress },
      relations: { user: true },
    });
    intent.status = NearIntentStatusEnumType.SUCCESS;
    await AppDataSource.manager.save(intent);
    await applyIntentStatusEffects(intent);

    const statuses = await Promise.all([first.id, second.id].map(async id =>
      (await AppDataSource.manager.findOneByOrFail(Invoice, { id })).status));
    expect(statuses).toEqual([InvoiceStatus.PAID, InvoiceStatus.PAID]);
  });

  test('the status endpoint reports every linked invoice with its snapshotted amount', async () => {
    const first = await seedInvoice(21);
    const second = await seedInvoice(5);
    await postQuote({
      type: 'PAYMENT', ids: [first.id, second.id], originAsset: 'nep141:usdc.origin.mock', refundTo: '0xpayer',
    }).expect(200);
    // The linked invoice edited after the quote: the snapshot, not the live total, is served.
    await AppDataSource.manager.update(Invoice, { id: first.id }, { total_amount: 999 });
    // 1Click reports SUCCESS (the sync stub leaves the stored status untouched).
    await AppDataSource.manager.update(NearIntent,
      { deposit_address: mockDepositAddress }, { status: NearIntentStatusEnumType.SUCCESS });

    const res = await appMock.post('/api/invoice/intents/status')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ depositAddress: mockDepositAddress })
      .expect(200);

    expect(res.body.invoices[first.id].status).toBe(InvoiceStatus.PAID);
    expect(res.body.invoices[second.id].status).toBe(InvoiceStatus.PAID);
    expect(Number(res.body.invoices[first.id].amount)).toBe(21);
    expect(Number(res.body.invoices[second.id].amount)).toBe(5);
  });

  test('a second commit covering an invoice already in flight is rejected (409)', async () => {
    const first = await seedInvoice(21);
    const second = await seedInvoice(5);
    await postQuote({
      type: 'PAYMENT', ids: [first.id], originAsset: 'nep141:usdc.origin.mock', refundTo: '0xpayer',
    }).expect(200);

    await postQuote({
      type: 'PAYMENT', ids: [first.id, second.id], originAsset: 'nep141:usdc.origin.mock', refundTo: '0xpayer',
    }).expect(409);

    // The overlapping batch reserved nothing - only the first intent exists.
    expect(await AppDataSource.manager.count(NearIntent, {})).toBe(1);
  });

  test('a dry quote is allowed while a payment attempt is in flight', async () => {
    const only = await seedInvoice(21);
    await postQuote({
      type: 'PAYMENT', ids: [only.id], originAsset: 'nep141:usdc.origin.mock', refundTo: '0xpayer',
    }).expect(200);

    await postQuote({
      type: 'PAYMENT', ids: [only.id], originAsset: 'nep141:usdc.origin.mock', refundTo: '0xpayer', dry: true,
    }).expect(200);
  });

  test('one not-ready invoice fails the whole batch and reserves nothing', async () => {
    const ready = await seedInvoice(21);
    const draft = await seedInvoice(5, { status: InvoiceStatus.DRAFT });

    await postQuote({
      type: 'PAYMENT', ids: [ready.id, draft.id], originAsset: 'nep141:usdc.origin.mock', refundTo: '0xpayer',
    }).expect(400);

    expect(await AppDataSource.manager.count(NearIntent, {})).toBe(0);
  });

  test('an invoice outside the payer team fails the whole batch (404)', async () => {
    const mine = await seedInvoice(21);
    const foreign = await seedInvoice(5, { team: undefined });

    await postQuote({
      type: 'PAYMENT', ids: [mine.id, foreign.id], originAsset: 'nep141:usdc.origin.mock', refundTo: '0xpayer',
    }).expect(404);

    expect(await AppDataSource.manager.count(NearIntent, {})).toBe(0);
  });

  test('a dry quote reserves nothing', async () => {
    const first = await seedInvoice(21);
    const second = await seedInvoice(5);

    const res = await postQuote({
      type: 'PAYMENT', ids: [first.id, second.id], originAsset: 'nep141:usdc.origin.mock', refundTo: '0xpayer', dry: true,
    }).expect(200);

    expect(res.body.quote).toBeTruthy();
    expect(await AppDataSource.manager.count(NearIntent, {})).toBe(0);
  });

  test('an empty ids list is rejected by the schema', async () => {
    await postQuote({
      type: 'PAYMENT', ids: [], originAsset: 'nep141:usdc.origin.mock', refundTo: '0xpayer',
    }).expect(400);
  });

  test("1Click's newer 1cs_v1 asset-id scheme passes the schema", async () => {
    const only = await seedInvoice(21);

    await postQuote({
      type: 'PAYMENT', ids: [only.id], originAsset: '1cs_v1:sol:token:usdc.mock', refundTo: 'solpayer',
      dry: true,
    }).expect(200);
  });

  test('a confidentiality override reaches the 1Click quote', async () => {
    const only = await seedInvoice(21);

    await postQuote({
      type: 'PAYMENT', ids: [only.id], originAsset: 'nep141:usdc.origin.mock', refundTo: '0xpayer',
      dry: true, confidentiality: 'basic',
    }).expect(200);

    const quoteArgs = (requestPaymentQuote as jest.Mock).mock.calls[0][0];
    expect(quoteArgs.confidentiality).toBe('basic');
  });

  test('a confidentiality level outside the shipped set is rejected by the schema', async () => {
    const only = await seedInvoice(21);

    await postQuote({
      type: 'PAYMENT', ids: [only.id], originAsset: 'nep141:usdc.origin.mock', refundTo: '0xpayer',
      dry: true, confidentiality: 'bogus',
    }).expect(400);

    // 'advanced' is real on the 1Click side but ships with the embedded-balances follow-up.
    await postQuote({
      type: 'PAYMENT', ids: [only.id], originAsset: 'nep141:usdc.origin.mock', refundTo: '0xpayer',
      dry: true, confidentiality: 'advanced',
    }).expect(400);
  });
});
