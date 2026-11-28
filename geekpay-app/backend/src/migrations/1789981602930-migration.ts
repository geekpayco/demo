import { MigrationInterface, QueryRunner } from "typeorm";

export class Migration1789981602930 implements MigrationInterface {
    name = 'Migration1789981602930'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX "public"."uq_near_intents_active_treasury_payout"`);
        await queryRunner.query(`ALTER TABLE "near_intents" ADD "treasury_tx_hash" character varying`);
        await queryRunner.query(`ALTER TABLE "near_intents" ADD "treasury_signed_tx" text`);
        await queryRunner.query(`CREATE UNIQUE INDEX "uq_near_intents_open_treasury_payout" ON "near_intents"  ("invoiceId") WHERE purpose IN ('WITHDRAWAL', 'REFUND') AND status IN ('PENDING_DEPOSIT', 'KNOWN_DEPOSIT_TX', 'PROCESSING', 'UNKNOWN', 'INCOMPLETE_DEPOSIT')`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX "public"."uq_near_intents_open_treasury_payout"`);
        await queryRunner.query(`ALTER TABLE "near_intents" DROP COLUMN "treasury_signed_tx"`);
        await queryRunner.query(`ALTER TABLE "near_intents" DROP COLUMN "treasury_tx_hash"`);
        await queryRunner.query(`CREATE UNIQUE INDEX "uq_near_intents_active_treasury_payout" ON "near_intents" USING btree ("invoiceId") WHERE ((purpose = ANY (ARRAY['WITHDRAWAL'::near_intents_purpose_enum, 'REFUND'::near_intents_purpose_enum])) AND (status = ANY (ARRAY['PENDING_DEPOSIT'::near_intents_status_enum, 'KNOWN_DEPOSIT_TX'::near_intents_status_enum, 'PROCESSING'::near_intents_status_enum])))`);
    }

}
