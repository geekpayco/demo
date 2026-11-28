import { MigrationInterface, QueryRunner } from "typeorm";

export class Migration1788269431903 implements MigrationInterface {
    name = 'Migration1788269431903'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "near_intent_payment_invoices" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), "amount" numeric NOT NULL, "intentId" uuid NOT NULL, "invoiceId" uuid NOT NULL, CONSTRAINT "PK_d6c90452c63284db02c04aa36af" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE UNIQUE INDEX "uq_near_intent_payment_invoices_intent_invoice" ON "near_intent_payment_invoices"  ("intentId", "invoiceId") `);
        await queryRunner.query(`ALTER TABLE "near_intent_payment_invoices" ADD CONSTRAINT "FK_05dbe47b305524e2f0d812397b2" FOREIGN KEY ("intentId") REFERENCES "near_intents"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "near_intent_payment_invoices" ADD CONSTRAINT "FK_2628d657047172e19424204f4ca" FOREIGN KEY ("invoiceId") REFERENCES "invoices"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "near_intent_payment_invoices" DROP CONSTRAINT "FK_2628d657047172e19424204f4ca"`);
        await queryRunner.query(`ALTER TABLE "near_intent_payment_invoices" DROP CONSTRAINT "FK_05dbe47b305524e2f0d812397b2"`);
        await queryRunner.query(`DROP INDEX "public"."uq_near_intent_payment_invoices_intent_invoice"`);
        await queryRunner.query(`DROP TABLE "near_intent_payment_invoices"`);
    }

}
