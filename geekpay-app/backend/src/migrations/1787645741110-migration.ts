import { MigrationInterface, QueryRunner } from "typeorm";

export class Migration1787645741110 implements MigrationInterface {
    name = 'Migration1787645741110'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TYPE "public"."invoices_payment_method_enum" AS ENUM('smart_contract', 'near_intents')`);
        await queryRunner.query(`ALTER TABLE "invoices" ADD "payment_method" "public"."invoices_payment_method_enum" NOT NULL DEFAULT 'smart_contract'`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "invoices" DROP COLUMN "payment_method"`);
        await queryRunner.query(`DROP TYPE "public"."invoices_payment_method_enum"`);
    }

}
