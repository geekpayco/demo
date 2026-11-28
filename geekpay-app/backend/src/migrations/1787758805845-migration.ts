import { MigrationInterface, QueryRunner } from "typeorm";

export class Migration1787758805845 implements MigrationInterface {
    name = 'Migration1787758805845'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "near_intents" ADD "withdrawal_signature" character varying`);
        await queryRunner.query(`CREATE UNIQUE INDEX "uq_near_intents_active_withdrawal" ON "near_intents"  ("invoiceId") WHERE purpose = 'WITHDRAWAL' AND status IN ('PENDING_DEPOSIT', 'KNOWN_DEPOSIT_TX', 'PROCESSING')`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX "public"."uq_near_intents_active_withdrawal"`);
        await queryRunner.query(`ALTER TABLE "near_intents" DROP COLUMN "withdrawal_signature"`);
    }

}
