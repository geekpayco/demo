import { MigrationInterface, QueryRunner } from "typeorm";

export class Migration1788176474860 implements MigrationInterface {
    name = 'Migration1788176474860'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX "public"."uq_near_intents_active_withdrawal"`);
        await queryRunner.query(`CREATE UNIQUE INDEX "uq_near_intents_active_treasury_payout" ON "near_intents"  ("invoiceId") WHERE purpose IN ('WITHDRAWAL', 'REFUND') AND status IN ('PENDING_DEPOSIT', 'KNOWN_DEPOSIT_TX', 'PROCESSING')`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX "public"."uq_near_intents_active_treasury_payout"`);
        await queryRunner.query(`CREATE UNIQUE INDEX "uq_near_intents_active_withdrawal" ON "near_intents" USING btree ("invoiceId") WHERE ((purpose = 'WITHDRAWAL'::near_intents_purpose_enum) AND (status = ANY (ARRAY['PENDING_DEPOSIT'::near_intents_status_enum, 'KNOWN_DEPOSIT_TX'::near_intents_status_enum, 'PROCESSING'::near_intents_status_enum])))`);
    }

}
