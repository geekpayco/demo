import config from 'config';
import { PgBoss } from 'pg-boss';
import { In, IsNull, Not } from 'typeorm';
import { AppDataSource } from '../utils/data-source';
import NearIntent from '../entities/near-intent.entity';
import { NearIntentPurposeEnumType, NearIntentStatusEnumType } from '../entities/model.entity';
import { mapInChunks } from '../utils/helpers';
import { broadcastSignedTx, getTxStatus, isTxSuccess } from '../utils/protocols/near';
import { applyIntentStatusEffects, syncIntentStatus, TREASURY_PAYOUT_PURPOSES } from './near-intents.service';

// Settlement happens on 1Click's side whether or not anyone is watching. The pay modal
// polls while it is open, but a payer who transfers and then closes the tab would leave
// the intent unsynced and the invoice unpaid forever - this sweep is the safety net.
// pg-boss keeps its queue in the same Postgres (its own self-managed "pgboss" schema);
// the queue's singleton policy keeps one sweep active at a time across backend instances.

const QUEUE = 'near-intents-sync';
const EVERY_MINUTE = '* * * * *';
// An unpaid quote is dead once its deadline lapses; the grace window keeps late REFUNDED
// transitions visible without sweeping abandoned quotes forever.
const DEADLINE_GRACE_MS = 24 * 60 * 60_000;
const SWEEP_BATCH = 100;
const SYNC_CONCURRENCY = 10;

// UNKNOWN and INCOMPLETE_DEPOSIT are swept too: both hold the payout gate, so they must keep
// re-syncing until 1Click reports something this code can classify as terminal.
const PENDING_STATUSES = [
  NearIntentStatusEnumType.PENDING_DEPOSIT,
  NearIntentStatusEnumType.KNOWN_DEPOSIT_TX,
  NearIntentStatusEnumType.PROCESSING,
  NearIntentStatusEnumType.UNKNOWN,
  NearIntentStatusEnumType.INCOMPLETE_DEPOSIT,
];

const sweepNearIntents = async (): Promise<{ checked: number; transitioned: number }> => {
  // Random order: with more pending intents than one batch, a fixed order would let a
  // backlog of abandoned quotes starve fresh settlements until the backlog ages out.
  // Ids first, relations second - TypeORM's join+take pagination cannot ORDER BY RANDOM().
  const ids = (await AppDataSource.manager
    .getRepository(NearIntent)
    .createQueryBuilder('intent')
    .select('intent.id', 'id')
    .where('intent.status IN (:...statuses)', { statuses: PENDING_STATUSES })
    .andWhere('intent.deadline > :cutoff', { cutoff: new Date(Date.now() - DEADLINE_GRACE_MS) })
    .orderBy('RANDOM()')
    .limit(SWEEP_BATCH)
    .getRawMany<{ id: string }>()).map(row => row.id);

  if (!ids.length) {
    return { checked: 0, transitioned: 0 };
  }

  const intents = await AppDataSource.manager.find(NearIntent, {
    where: { id: In(ids) },
    relations: { withdrawalInvoice: true, user: true },
  });

  // Bounded concurrency: chunks keep the sweep fast without firing the whole batch at
  // 1Click at once, and one unreachable upstream must not starve the rest of the batch.
  const results = await mapInChunks(intents, SYNC_CONCURRENCY, async intent => {
    const before = intent.status;
    try {
      const synced = await syncIntentStatus(intent);
      await applyIntentStatusEffects(synced);

      return synced.status !== before;
    } catch (error) {
      console.error(`[near-intents-indexer] sync failed for ${intent.deposit_address}`, error);

      return false;
    }
  });
  const transitioned = results.filter(Boolean).length;

  if (intents.length) {
    console.log(`[near-intents-indexer] checked ${intents.length}, transitioned ${transitioned}`);
  }

  return { checked: intents.length, transitioned };
};

// A payment quote that never received a deposit is dead once past the grace window the sweep
// stops at - mark it ABANDONED so it reaches a terminal state instead of sitting
// PENDING_DEPOSIT forever. A payment moved no funds, so a blind batch abandon is safe here;
// payouts moved treasury funds and need the extra care in reconcileAbandonedPayouts
// below (a final sync before any abandon).
const reconcileAbandonedPayments = async (): Promise<number> => {
  const { affected } = await AppDataSource.manager
    .getRepository(NearIntent)
    .createQueryBuilder()
    .update()
    .set({ status: NearIntentStatusEnumType.ABANDONED })
    .where('purpose = :purpose', { purpose: NearIntentPurposeEnumType.PAYMENT })
    .andWhere('status = :pending', { pending: NearIntentStatusEnumType.PENDING_DEPOSIT })
    .andWhere('deadline < :cutoff', { cutoff: new Date(Date.now() - DEADLINE_GRACE_MS) })
    .execute();

  if (affected) {
    console.log(`[near-intents-indexer] abandoned ${affected} expired payment intents`);
  }

  return affected ?? 0;
};

// A payout whose treasury transfer outcome was lost - the RPC timed out mid-broadcast, or the
// process died between persisting the signed bytes and the send - self-heals here: while the
// quote is still live, re-broadcast the persisted bytes. Their nonce is fixed, so the chain
// executes the transfer at most once no matter how often this fires - unlike re-signing, this
// retry can never double-pay. The DB-side age floor keeps the sweep off sends the controller
// is still awaiting (created_at is a plain timestamp, so it is only comparable in the DB's
// own clock).
export const rebroadcastStuckPayouts = async (): Promise<number> => {
  const treasuryAccount = config.get<string>('nearIntentsTreasuryAccount');
  const ids = (await AppDataSource.manager
    .getRepository(NearIntent)
    .createQueryBuilder('intent')
    .select('intent.id', 'id')
    .where('intent.purpose IN (:...purposes)', { purposes: TREASURY_PAYOUT_PURPOSES })
    .andWhere('intent.status = :pending', { pending: NearIntentStatusEnumType.PENDING_DEPOSIT })
    .andWhere('intent.treasury_signed_tx IS NOT NULL')
    .andWhere('intent.treasury_tx_hash IS NOT NULL')
    .andWhere('intent.deadline > :now', { now: new Date() })
    .andWhere('intent.created_at < NOW() - make_interval(mins => 2)')
    .limit(SWEEP_BATCH)
    .getRawMany<{ id: string }>()).map(row => row.id);

  if (!ids.length) {
    return 0;
  }

  const intents = await AppDataSource.manager.find(NearIntent, { where: { id: In(ids) } });

  const results = await mapInChunks(intents, SYNC_CONCURRENCY, async intent => {
    try {
      // Already on chain: the deposit either settles or 1Click refunds it - nothing to heal.
      // No answer (mainnet times out on an unknown hash) reads as unknown here: re-sending
      // the same bytes is safe either way, that is the whole point of persisting them.
      const outcome = await getTxStatus(intent.treasury_tx_hash!, treasuryAccount).catch((error) => {
        console.error(`[near-intents-indexer] tx status check failed for ${intent.treasury_tx_hash} (${intent.deposit_address}), treating as unknown and re-broadcasting`, error);

        return undefined;
      });
      if (outcome) {
        return false;
      }

      const broadcast = await broadcastSignedTx(intent.treasury_signed_tx!);
      if (!isTxSuccess(broadcast)) {
        // Executed and failed on chain: nothing moved, the nonce is spent, the bytes are
        // dead - release the payout gate so a fresh attempt can be quoted. Conditional on the
        // row still being the one we sent (still pending, still our bytes) - a concurrent
        // transition wins and this no-ops.
        const failed = await AppDataSource.manager.update(
          NearIntent,
          { id: intent.id, status: NearIntentStatusEnumType.PENDING_DEPOSIT, treasury_signed_tx: Not(IsNull()) },
          { status: NearIntentStatusEnumType.FAILED },
        );
        console.error(`[near-intents-indexer] re-broadcast transfer ${intent.treasury_tx_hash} failed on-chain for ${intent.deposit_address} (marked FAILED: ${Boolean(failed.affected)})`);

        return false;
      }

      console.log(`[near-intents-indexer] re-broadcast treasury transfer ${intent.treasury_tx_hash} for ${intent.deposit_address}`);

      return true;
    } catch (error) {
      console.error(`[near-intents-indexer] re-broadcast failed for ${intent.deposit_address}`, error);

      return false;
    }
  });

  return results.filter(Boolean).length;
};

// A treasury payout (withdrawal or refund) stuck at PENDING_DEPOSIT past the grace window
// needs a final reconciliation, not a blind abandon: the treasury already sent funds, so sync
// 1Click one last time first. If it advanced, applyIntentStatusEffects handles it (SUCCESS
// settles the invoice; REFUNDED returns the funds to the treasury and leaves the invoice paid,
// so the payout can be retried). Abandoning is then decided by the chain, not by 1Click's
// silence: once a transfer was signed, only a definitive on-chain Failure abandons - every
// other answer holds the single-payout gate for an operator, because releasing it while the
// money may be out is exactly the double-payout window. A payout with no signed transfer at
// all (crashed before signing) abandons on 1Click's silence alone. Both payout purposes are
// swept: a stuck intent of either kind holds the shared single-payout gate, and a REFUND left
// pending forever would block the contractor's withdrawal indefinitely.
export const reconcileAbandonedPayouts = async (): Promise<number> => {
  const ids = (await AppDataSource.manager
    .getRepository(NearIntent)
    .createQueryBuilder('intent')
    .select('intent.id', 'id')
    .where('intent.purpose IN (:...purposes)', { purposes: TREASURY_PAYOUT_PURPOSES })
    .andWhere('intent.status = :pending', { pending: NearIntentStatusEnumType.PENDING_DEPOSIT })
    .andWhere('intent.deadline < :cutoff', { cutoff: new Date(Date.now() - DEADLINE_GRACE_MS) })
    .limit(SWEEP_BATCH)
    .getRawMany<{ id: string }>()).map(row => row.id);

  if (!ids.length) {
    return 0;
  }

  const intents = await AppDataSource.manager.find(NearIntent, {
    where: { id: In(ids) },
    relations: { withdrawalInvoice: true, user: true },
  });

  const results = await mapInChunks(intents, SYNC_CONCURRENCY, async intent => {
    try {
      const synced = await syncIntentStatus(intent);
      await applyIntentStatusEffects(synced);
      if (synced.status !== NearIntentStatusEnumType.PENDING_DEPOSIT) {
        return false;
      }

      // Ask the chain before releasing the gate. The ONLY answer that abandons a payout
      // whose transfer was signed is a definitive on-chain Failure - executed, moved nothing,
      // nonce spent. Everything else holds for an operator: success means the funds are out
      // with 1Click silent, and "the node does not know the hash" is NOT proof of
      // non-execution (non-archival nodes garbage-collect executed transactions, and this
      // sweep runs 24h+ after the send). An RPC error throws into the catch below and holds
      // too. Releasing the gate on anything less than proof is the double-payout window.
      if (intent.treasury_tx_hash) {
        const treasuryAccount = config.get<string>('nearIntentsTreasuryAccount');
        const outcome = await getTxStatus(intent.treasury_tx_hash, treasuryAccount);
        if (!outcome || isTxSuccess(outcome)) {
          console.error(
            `[near-intents-indexer] payout ${intent.deposit_address} stuck with a signed transfer `
            + `(${intent.treasury_tx_hash}, on-chain: ${outcome ? 'succeeded' : 'unknown'}) - holding the payout gate, needs an operator`,
          );

          return false;
        }
      }

      // Conditional on the row still being PENDING_DEPOSIT - the sync above may have raced.
      const result = await AppDataSource.manager.update(
        NearIntent,
        { id: intent.id, status: NearIntentStatusEnumType.PENDING_DEPOSIT },
        { status: NearIntentStatusEnumType.ABANDONED },
      );

      return Boolean(result.affected);
    } catch (error) {
      console.error(`[near-intents-indexer] payout reconcile failed for ${intent.deposit_address}`, error);

      return false;
    }
  });
  const abandoned = results.filter(Boolean).length;

  if (abandoned) {
    console.log(`[near-intents-indexer] abandoned ${abandoned} stuck payout intents`);
  }

  return abandoned;
};

export const startNearIntentsIndexer = async (): Promise<void> => {
  const { username, ...postgres } = config.get<{
    host: string;
    port: number;
    username: string;
    password: string;
    database: string;
  }>('postgresConfig');

  const boss = new PgBoss({ ...postgres, user: username });
  boss.on('error', error => {
    console.error('[near-intents-indexer]', error);
  });

  await boss.start();
  await boss.createQueue(QUEUE, { policy: 'singleton' });
  await boss.schedule(QUEUE, EVERY_MINUTE);
  await boss.work(QUEUE, async () => {
    await sweepNearIntents();
    await rebroadcastStuckPayouts();
    await reconcileAbandonedPayments();
    await reconcileAbandonedPayouts();
  });

  console.log('[near-intents-indexer] sweeping every minute');
};
