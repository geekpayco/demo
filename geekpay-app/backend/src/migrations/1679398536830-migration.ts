import { MigrationInterface, QueryRunner } from "typeorm";

export class migration1679398536830 implements MigrationInterface {
    name = 'migration1679398536830'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "transactions" ADD "token_price" numeric NOT NULL DEFAULT '0'`);
        await queryRunner.query(`ALTER TABLE "invoices" ADD "token_price" numeric NOT NULL DEFAULT '0'`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "invoices" DROP COLUMN "token_price"`);
        await queryRunner.query(`ALTER TABLE "transactions" DROP COLUMN "token_price"`);
    }

}
