import { MigrationInterface, QueryRunner } from "typeorm";

// Data-only migration, written by hand - the typeorm CLI generates schema diffs, not data
// moves. Payment intents used to carry their invoice on the row itself; the unified model
// links every payment's invoices through near_intent_payment_invoices, so each existing
// PAYMENT row gets one link (amount = the invoice total it was quoted for) and drops the
// direct relation, which now belongs to treasury payouts only.
export class Migration1788269431904 implements MigrationInterface {
    name = 'Migration1788269431904'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`INSERT INTO "near_intent_payment_invoices" ("intentId", "invoiceId", "amount") SELECT "ni"."id", "ni"."invoiceId", "i"."total_amount" FROM "near_intents" "ni" INNER JOIN "invoices" "i" ON "i"."id" = "ni"."invoiceId" WHERE "ni"."purpose" = 'PAYMENT' ON CONFLICT ("intentId", "invoiceId") DO NOTHING`);
        await queryRunner.query(`UPDATE "near_intents" SET "invoiceId" = NULL WHERE "purpose" = 'PAYMENT'`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`UPDATE "near_intents" SET "invoiceId" = "l"."invoiceId" FROM "near_intent_payment_invoices" "l" WHERE "l"."intentId" = "near_intents"."id" AND "near_intents"."purpose" = 'PAYMENT'`);
        await queryRunner.query(`DELETE FROM "near_intent_payment_invoices" USING "near_intents" WHERE "near_intent_payment_invoices"."intentId" = "near_intents"."id" AND "near_intents"."purpose" = 'PAYMENT'`);
    }

}
