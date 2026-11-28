import { setupTestServer } from '../utils/setupTestServer';
import { AppDataSource } from '../../src/utils/data-source';
import NearIntent from '../../src/entities/near-intent.entity';
import {
  NearIntentPurposeEnumType,
  NearIntentStatusEnumType,
} from '../../src/entities/model.entity';

// The reconcile calls 1Click (mainnet-only) and mutates invoices; stub both so the test
// exercises only the query + abandon decision against the dedicated `_test` database. Names are
// prefixed `mock` so jest allows the hoisted factory to reference them.
const mockSyncIntentStatus = jest.fn();
const mockApplyIntentStatusEffects = jest.fn(async (_intent: unknown) => undefined);
jest.mock('../../src/services/near-intents.service', () => ({
  ...jest.requireActual('../../src/services/near-intents.service'),
  syncIntentStatus: (intent: unknown) => mockSyncIntentStatus(intent),
  applyIntentStatusEffects: (intent: unknown) => mockApplyIntentStatusEffects(intent),
}));

// The chain is stubbed the same way: getTxStatus answers "has the treasury transfer
// executed", broadcastSignedTx (re-)sends persisted bytes, signFtTransfer hands out the
// signed artifact. isTxSuccess stays real (pure).
const mockGetTxStatus = jest.fn(async (_hash: string, _signer: string): Promise<unknown> => null);
const mockBroadcastSignedTx = jest.fn(async (_bytes: string): Promise<unknown> => ({ status: { SuccessValue: '' } }));
const mockSignFtTransfer = jest.fn(async () => ({ txHash: 'signed-hash', signedTx: 'signed-bytes' }));
jest.mock('../../src/utils/protocols/near', () => ({
  ...jest.requireActual('../../src/utils/protocols/near'),
  getTxStatus: (hash: string, signer: string) => mockGetTxStatus(hash, signer),
  broadcastSignedTx: (bytes: string) => mockBroadcastSignedTx(bytes),
  signFtTransfer: () => mockSignFtTransfer(),
  getViewFunctionResult: jest.fn(async () => 1), // deposit address always storage-registered
  decodeSignedTxNonce: jest.fn(() => '0'),
}));

// eslint-disable-next-line import/first
import {
  rebroadcastStuckPayouts, reconcileAbandonedPayouts,
} from '../../src/services/near-intents-indexer.service';
// eslint-disable-next-line import/first
import { submitTreasuryDeposit } from '../../src/services/near-intents.service';

setupTestServer();

const GRACE_MS = 24 * 60 * 60 * 1000;
const pastGrace = () => new Date(Date.now() - GRACE_MS - 60_000);
const withinGrace = () => new Date(Date.now() - 60_000);

const seedIntent = (over: Partial<NearIntent>): Promise<NearIntent> =>
  AppDataSource.manager.save(AppDataSource.manager.create(NearIntent, {
    deposit_address: `dep-${Date.now()}-${Math.floor(Math.random() * 1e9)}`,
    origin_asset: 'nep141:usdc',
    destination_asset: 'nep141:usdc',
    amount_in: '4000000',
    amount_out: '3900000',
    status: NearIntentStatusEnumType.PENDING_DEPOSIT,
    purpose: NearIntentPurposeEnumType.WITHDRAWAL,
    deadline: pastGrace(),
    ...over,
  }));

describe('reconcileAbandonedPayouts', () => {
  beforeEach(async () => {
    mockSyncIntentStatus.mockReset();
    mockApplyIntentStatusEffects.mockReset();
    mockGetTxStatus.mockReset();
    mockGetTxStatus.mockResolvedValue(null);
    mockBroadcastSignedTx.mockReset();
    await AppDataSource.query('DELETE FROM near_intents');
  });

  test('marks a stuck withdrawal past the grace window ABANDONED when 1Click still shows no deposit', async () => {
    mockSyncIntentStatus.mockImplementation(async (i: NearIntent) => i); // unchanged -> still PENDING_DEPOSIT
    const stuck = await seedIntent({});

    const count = await reconcileAbandonedPayouts();

    expect(count).toBe(1);
    expect(mockSyncIntentStatus).toHaveBeenCalledTimes(1);
    const reloaded = await AppDataSource.manager.findOneByOrFail(NearIntent, { id: stuck.id });
    expect(reloaded.status).toBe(NearIntentStatusEnumType.ABANDONED);
  });

  test('leaves a withdrawal still within the grace window untouched (not even synced)', async () => {
    mockSyncIntentStatus.mockImplementation(async (i: NearIntent) => i);
    const fresh = await seedIntent({ deadline: withinGrace() });

    const count = await reconcileAbandonedPayouts();

    expect(count).toBe(0);
    expect(mockSyncIntentStatus).not.toHaveBeenCalled();
    const reloaded = await AppDataSource.manager.findOneByOrFail(NearIntent, { id: fresh.id });
    expect(reloaded.status).toBe(NearIntentStatusEnumType.PENDING_DEPOSIT);
  });

  test('does NOT abandon when the final sync advanced the intent (e.g. 1Click REFUNDED)', async () => {
    mockSyncIntentStatus.mockImplementation(async (i: NearIntent) => {
      i.status = NearIntentStatusEnumType.REFUNDED;

      return i;
    });
    const stuck = await seedIntent({});

    const count = await reconcileAbandonedPayouts();

    expect(count).toBe(0);
    expect(mockApplyIntentStatusEffects).toHaveBeenCalledTimes(1);
    const reloaded = await AppDataSource.manager.findOneByOrFail(NearIntent, { id: stuck.id });
    expect(reloaded.status).not.toBe(NearIntentStatusEnumType.ABANDONED);
  });

  test('ignores PAYMENT intents - only payouts are reconciled here', async () => {
    mockSyncIntentStatus.mockImplementation(async (i: NearIntent) => i);
    const payment = await seedIntent({ purpose: NearIntentPurposeEnumType.PAYMENT });

    const count = await reconcileAbandonedPayouts();

    expect(count).toBe(0);
    expect(mockSyncIntentStatus).not.toHaveBeenCalled();
    const reloaded = await AppDataSource.manager.findOneByOrFail(NearIntent, { id: payment.id });
    expect(reloaded.status).toBe(NearIntentStatusEnumType.PENDING_DEPOSIT);
  });

  test('abandons a stuck REFUND too - a pending refund holds the shared payout gate', async () => {
    mockSyncIntentStatus.mockImplementation(async (i: NearIntent) => i);
    const stuck = await seedIntent({ purpose: NearIntentPurposeEnumType.REFUND });

    const count = await reconcileAbandonedPayouts();

    expect(count).toBe(1);
    const reloaded = await AppDataSource.manager.findOneByOrFail(NearIntent, { id: stuck.id });
    expect(reloaded.status).toBe(NearIntentStatusEnumType.ABANDONED);
  });

  test('holds the gate when the treasury transfer provably moved funds on chain', async () => {
    mockSyncIntentStatus.mockImplementation(async (i: NearIntent) => i);
    mockGetTxStatus.mockResolvedValue({ status: { SuccessValue: '' } });
    const stuck = await seedIntent({ treasury_tx_hash: 'tx-funds-out', treasury_signed_tx: 'bytes' });

    const count = await reconcileAbandonedPayouts();

    expect(count).toBe(0);
    expect(mockGetTxStatus).toHaveBeenCalledWith('tx-funds-out', expect.any(String));
    const reloaded = await AppDataSource.manager.findOneByOrFail(NearIntent, { id: stuck.id });
    expect(reloaded.status).toBe(NearIntentStatusEnumType.PENDING_DEPOSIT);
  });

  test('holds when the chain does not know the hash - GC on non-archival nodes makes "unknown" no proof', async () => {
    mockSyncIntentStatus.mockImplementation(async (i: NearIntent) => i);
    mockGetTxStatus.mockResolvedValue(null);
    const stuck = await seedIntent({ treasury_tx_hash: 'tx-unknown', treasury_signed_tx: 'bytes' });

    const count = await reconcileAbandonedPayouts();

    expect(count).toBe(0);
    const reloaded = await AppDataSource.manager.findOneByOrFail(NearIntent, { id: stuck.id });
    expect(reloaded.status).toBe(NearIntentStatusEnumType.PENDING_DEPOSIT);
  });

  test('abandons when the transfer executed but failed on chain - no funds moved', async () => {
    mockSyncIntentStatus.mockImplementation(async (i: NearIntent) => i);
    mockGetTxStatus.mockResolvedValue({ status: { Failure: { error_type: 'whatever' } } });
    const stuck = await seedIntent({ treasury_tx_hash: 'tx-failed', treasury_signed_tx: 'bytes' });

    const count = await reconcileAbandonedPayouts();

    expect(count).toBe(1);
    const reloaded = await AppDataSource.manager.findOneByOrFail(NearIntent, { id: stuck.id });
    expect(reloaded.status).toBe(NearIntentStatusEnumType.ABANDONED);
  });

  test('holds the abandon when the chain gives no answer - ambiguity is not proof', async () => {
    mockSyncIntentStatus.mockImplementation(async (i: NearIntent) => i);
    mockGetTxStatus.mockRejectedValue(new Error('RequestTimeoutError'));
    const stuck = await seedIntent({ treasury_tx_hash: 'tx-ambiguous', treasury_signed_tx: 'bytes' });

    const count = await reconcileAbandonedPayouts();

    expect(count).toBe(0);
    const reloaded = await AppDataSource.manager.findOneByOrFail(NearIntent, { id: stuck.id });
    expect(reloaded.status).toBe(NearIntentStatusEnumType.PENDING_DEPOSIT);
  });
});

describe('rebroadcastStuckPayouts', () => {
  const aged = async (intent: NearIntent): Promise<NearIntent> => {
    // Past the age floor that keeps the sweep off sends the controller is still awaiting.
    await AppDataSource.query(
      `UPDATE near_intents SET created_at = NOW() - INTERVAL '5 minutes' WHERE id = $1`,
      [intent.id],
    );

    return intent;
  };

  beforeEach(async () => {
    mockGetTxStatus.mockReset();
    mockGetTxStatus.mockResolvedValue(null);
    mockBroadcastSignedTx.mockReset();
    mockBroadcastSignedTx.mockResolvedValue({ status: { SuccessValue: '' } });
    await AppDataSource.query('DELETE FROM near_intents');
  });

  test('re-broadcasts the persisted bytes when the chain has never seen the transfer', async () => {
    await aged(await seedIntent({
      deadline: new Date(Date.now() + 60 * 60_000),
      treasury_tx_hash: 'tx-lost',
      treasury_signed_tx: 'the-exact-signed-bytes',
    }));

    const count = await rebroadcastStuckPayouts();

    expect(count).toBe(1);
    expect(mockBroadcastSignedTx).toHaveBeenCalledWith('the-exact-signed-bytes');
  });

  test('re-broadcasts when the chain gives no answer - same bytes are safe either way', async () => {
    mockGetTxStatus.mockRejectedValue(new Error('RequestTimeoutError'));
    await aged(await seedIntent({
      deadline: new Date(Date.now() + 60 * 60_000),
      treasury_tx_hash: 'tx-ambiguous',
      treasury_signed_tx: 'bytes',
    }));

    const count = await rebroadcastStuckPayouts();

    expect(count).toBe(1);
    expect(mockBroadcastSignedTx).toHaveBeenCalledWith('bytes');
  });

  test('does not re-broadcast a transfer the chain already knows', async () => {
    mockGetTxStatus.mockResolvedValue({ status: { SuccessValue: '' } });
    await aged(await seedIntent({
      deadline: new Date(Date.now() + 60 * 60_000),
      treasury_tx_hash: 'tx-landed',
      treasury_signed_tx: 'bytes',
    }));

    const count = await rebroadcastStuckPayouts();

    expect(count).toBe(0);
    expect(mockBroadcastSignedTx).not.toHaveBeenCalled();
  });

  test('marks the row FAILED when a re-broadcast lands but fails on chain', async () => {
    mockBroadcastSignedTx.mockResolvedValue({ status: { Failure: {} } });
    const stuck = await aged(await seedIntent({
      deadline: new Date(Date.now() + 60 * 60_000),
      treasury_tx_hash: 'tx-lands-failing',
      treasury_signed_tx: 'bytes',
    }));

    const count = await rebroadcastStuckPayouts();

    expect(count).toBe(0);
    const reloaded = await AppDataSource.manager.findOneByOrFail(NearIntent, { id: stuck.id });
    expect(reloaded.status).toBe(NearIntentStatusEnumType.FAILED);
  });

  test('leaves fresh sends and expired quotes alone', async () => {
    // Fresh: still inside the age floor - the controller may still be awaiting its broadcast.
    await seedIntent({
      deadline: new Date(Date.now() + 60 * 60_000),
      treasury_tx_hash: 'tx-fresh',
      treasury_signed_tx: 'bytes',
    });
    // Expired: past its quote deadline - re-sending into a dead quote helps nobody.
    await aged(await seedIntent({
      deadline: new Date(Date.now() - 60_000),
      treasury_tx_hash: 'tx-expired',
      treasury_signed_tx: 'bytes',
    }));

    const count = await rebroadcastStuckPayouts();

    expect(count).toBe(0);
    expect(mockBroadcastSignedTx).not.toHaveBeenCalled();
  });
});

describe('submitTreasuryDeposit', () => {
  beforeEach(async () => {
    mockSignFtTransfer.mockReset();
    mockSignFtTransfer.mockResolvedValue({ txHash: 'signed-hash', signedTx: 'signed-bytes' });
    mockBroadcastSignedTx.mockReset();
    mockBroadcastSignedTx.mockResolvedValue({ status: { SuccessValue: '' } });
    await AppDataSource.query('DELETE FROM near_intents');
  });

  test('persists the signed transfer on the row BEFORE broadcasting - the core invariant', async () => {
    const intent = await seedIntent({ deadline: new Date(Date.now() + 60 * 60_000) });

    // The broadcast reads the row back mid-flight: hash and bytes must already be committed,
    // otherwise a crash during the broadcast would lose the only record of a tx that can
    // move funds.
    let rowAtBroadcast: NearIntent | null = null;
    mockBroadcastSignedTx.mockImplementation(async () => {
      rowAtBroadcast = await AppDataSource.manager.findOneByOrFail(NearIntent, { id: intent.id });

      return { status: { SuccessValue: '' } };
    });

    await submitTreasuryDeposit(intent);

    expect(mockBroadcastSignedTx).toHaveBeenCalledWith('signed-bytes');
    expect(rowAtBroadcast!.treasury_tx_hash).toBe('signed-hash');
    expect(rowAtBroadcast!.treasury_signed_tx).toBe('signed-bytes');
  });

  test('marks the row FAILED and throws when the transfer executes but fails on chain', async () => {
    mockBroadcastSignedTx.mockResolvedValue({ status: { Failure: {} } });
    const intent = await seedIntent({ deadline: new Date(Date.now() + 60 * 60_000) });

    await expect(submitTreasuryDeposit(intent)).rejects.toThrow('failed on-chain');

    const reloaded = await AppDataSource.manager.findOneByOrFail(NearIntent, { id: intent.id });
    expect(reloaded.status).toBe(NearIntentStatusEnumType.FAILED);
    expect(reloaded.treasury_tx_hash).toBe('signed-hash');
  });
});
