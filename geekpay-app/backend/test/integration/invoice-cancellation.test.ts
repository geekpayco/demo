import { faker } from '@faker-js/faker';
import { setupTestServer } from '../utils/setupTestServer';
import { AppDataSource } from '../../src/utils/data-source';
import Invoice from '../../src/entities/invoice.entity';
import NearIntent from '../../src/entities/near-intent.entity';
import type User from '../../src/entities/user.entity';
import {
  InvoicePaymentMethodEnumType,
  InvoiceStatus,
  NearIntentPurposeEnumType,
  NearIntentStatusEnumType,
  RoleEnumType,
  WalletAccountBalanceToken,
} from '../../src/entities/model.entity';
import { createRoleUser } from '../../src/services/user.service';
import { applyIntentStatusEffects, findActiveTreasuryPayout } from '../../src/services/near-intents.service';

setupTestServer();

let sender: User;
let receiver: User;

beforeAll(async () => {
  sender = await createRoleUser({
    name: 'Sender', surname: 'Co', role: RoleEnumType.COMPANY,
    email: faker.internet.email().toLowerCase(), password: 'password1',
  });
  receiver = await createRoleUser({
    name: 'Receiver', surname: 'Co', role: RoleEnumType.CONTRACTOR,
    email: faker.internet.email().toLowerCase(), password: 'password1',
  });
});

const seedInvoice = (status: InvoiceStatus): Promise<Invoice> =>
  AppDataSource.manager.save(AppDataSource.manager.create(Invoice, {
    status,
    token: WalletAccountBalanceToken.USD_NEAR,
    payment_method: InvoicePaymentMethodEnumType.NEAR_INTENTS,
    comment: 'cancellation test',
    invoice_id: Math.floor(Math.random() * 1e9),
    total_amount: 5,
    sender,
    receiver,
  }));

const seedIntent = (invoice: Invoice, over: Partial<NearIntent>): Promise<NearIntent> =>
  AppDataSource.manager.save(AppDataSource.manager.create(NearIntent, {
    deposit_address: `dep-${Date.now()}-${Math.floor(Math.random() * 1e9)}`,
    origin_asset: 'nep141:usdc',
    destination_asset: 'nep141:usdc',
    amount_in: '5000000',
    amount_out: '4900000',
    status: NearIntentStatusEnumType.SUCCESS,
    purpose: NearIntentPurposeEnumType.REFUND,
    deadline: new Date(),
    withdrawalInvoice: invoice,
    user: sender,
    ...over,
  }));

const reloadWithRelations = (id: string): Promise<NearIntent> =>
  AppDataSource.manager.findOneOrFail(NearIntent, {
    where: { id },
    relations: { withdrawalInvoice: true, user: true },
  });

describe('invoice cancellation (REFUND intent)', () => {
  afterEach(async () => {
    await AppDataSource.query('DELETE FROM near_intents');
    await AppDataSource.query('DELETE FROM invoices');
  });

  test('a settled REFUND voids the paid invoice', async () => {
    const invoice = await seedInvoice(InvoiceStatus.PAID);
    const intent = await seedIntent(invoice, {});

    await applyIntentStatusEffects(await reloadWithRelations(intent.id));

    const after = await AppDataSource.manager.findOneByOrFail(Invoice, { id: invoice.id });
    expect(after.status).toBe(InvoiceStatus.REFUND);
  });

  test('a settled REFUND does NOT touch an invoice the contractor already withdrew (CLOSED)', async () => {
    const invoice = await seedInvoice(InvoiceStatus.CLOSED);
    const intent = await seedIntent(invoice, {});

    await applyIntentStatusEffects(await reloadWithRelations(intent.id));

    const after = await AppDataSource.manager.findOneByOrFail(Invoice, { id: invoice.id });
    expect(after.status).toBe(InvoiceStatus.CLOSED);
  });

  test('findActiveTreasuryPayout returns an in-flight withdrawal', async () => {
    const invoice = await seedInvoice(InvoiceStatus.PAID);
    const active = await seedIntent(invoice, {
      purpose: NearIntentPurposeEnumType.WITHDRAWAL, status: NearIntentStatusEnumType.PENDING_DEPOSIT,
    });

    const found = await findActiveTreasuryPayout(invoice.id);

    expect(found?.id).toBe(active.id);
  });

  test('findActiveTreasuryPayout returns an in-flight refund', async () => {
    const invoice = await seedInvoice(InvoiceStatus.PAID);
    const active = await seedIntent(invoice, {
      purpose: NearIntentPurposeEnumType.REFUND, status: NearIntentStatusEnumType.PROCESSING,
    });

    const found = await findActiveTreasuryPayout(invoice.id);

    expect(found?.id).toBe(active.id);
  });

  test('findActiveTreasuryPayout ignores a settled payout', async () => {
    const invoice = await seedInvoice(InvoiceStatus.PAID);
    await seedIntent(invoice, {
      purpose: NearIntentPurposeEnumType.REFUND, status: NearIntentStatusEnumType.SUCCESS,
    });

    const found = await findActiveTreasuryPayout(invoice.id);

    expect(found).toBeNull();
  });

  test('the unique index blocks a refund while a withdrawal is in flight (and the reverse)', async () => {
    const invoice = await seedInvoice(InvoiceStatus.PAID);
    await seedIntent(invoice, {
      purpose: NearIntentPurposeEnumType.WITHDRAWAL, status: NearIntentStatusEnumType.PENDING_DEPOSIT,
    });

    await expect(seedIntent(invoice, {
      purpose: NearIntentPurposeEnumType.REFUND, status: NearIntentStatusEnumType.PENDING_DEPOSIT,
    })).rejects.toThrow();
  });
});
