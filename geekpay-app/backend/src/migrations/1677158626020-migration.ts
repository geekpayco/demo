import { MigrationInterface, QueryRunner } from "typeorm";

export class migration1677158626020 implements MigrationInterface {
    name = 'migration1677158626020'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "invoices" ADD "sender_account_id" character varying`);
        await queryRunner.query(`ALTER TABLE "invoices" ADD "receiver_account_id" character varying`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "invoices" DROP COLUMN "receiver_account_id"`);
        await queryRunner.query(`ALTER TABLE "invoices" DROP COLUMN "sender_account_id"`);
    }

}
