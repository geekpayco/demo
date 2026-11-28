import { MigrationInterface, QueryRunner } from "typeorm";

export class migration1675435889578 implements MigrationInterface {
    name = 'migration1675435889578'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "transactions" DROP COLUMN "gas"`);
        await queryRunner.query(`ALTER TABLE "transactions" ADD "gasUsed" numeric NOT NULL DEFAULT '0'`);
        await queryRunner.query(`ALTER TABLE "transactions" ADD "gasPrice" numeric NOT NULL DEFAULT '0'`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "transactions" DROP COLUMN "gasPrice"`);
        await queryRunner.query(`ALTER TABLE "transactions" DROP COLUMN "gasUsed"`);
        await queryRunner.query(`ALTER TABLE "transactions" ADD "gas" numeric NOT NULL DEFAULT '0'`);
    }

}
