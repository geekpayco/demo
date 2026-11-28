import { MigrationInterface, QueryRunner } from "typeorm";

export class migration1685625277904 implements MigrationInterface {
    name = 'migration1685625277904'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "invoices" ADD "custom_invoice_id" character varying`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "invoices" DROP COLUMN "custom_invoice_id"`);
    }

}
