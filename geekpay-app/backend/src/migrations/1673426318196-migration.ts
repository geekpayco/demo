import { MigrationInterface, QueryRunner } from "typeorm";

export class migration1673426318196 implements MigrationInterface {
    name = 'migration1673426318196'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TYPE "public"."transactions_token_enum" AS ENUM('dac17f958d2ee523a2206206994597c13d831ec7.factory.bridge.near', 'usdt.fakes.testnet', 'a0b86991c6218b36c1d19d4a2e9eb0ce3606eb48.factory.bridge.near', 'usdc.fakes.testnet', 'near', 'eth')`);
        await queryRunner.query(`ALTER TABLE "transactions" ADD "token" "public"."transactions_token_enum" NOT NULL DEFAULT 'dac17f958d2ee523a2206206994597c13d831ec7.factory.bridge.near'`);
        await queryRunner.query(`ALTER TABLE "transactions" ADD "amount" numeric NOT NULL DEFAULT '0'`);
        await queryRunner.query(`CREATE TYPE "public"."invoices_token_enum" AS ENUM('dac17f958d2ee523a2206206994597c13d831ec7.factory.bridge.near', 'usdt.fakes.testnet', 'a0b86991c6218b36c1d19d4a2e9eb0ce3606eb48.factory.bridge.near', 'usdc.fakes.testnet', 'near', 'eth')`);
        await queryRunner.query(`ALTER TABLE "invoices" ADD "token" "public"."invoices_token_enum" NOT NULL DEFAULT 'dac17f958d2ee523a2206206994597c13d831ec7.factory.bridge.near'`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "invoices" DROP COLUMN "token"`);
        await queryRunner.query(`DROP TYPE "public"."invoices_token_enum"`);
        await queryRunner.query(`ALTER TABLE "transactions" DROP COLUMN "amount"`);
        await queryRunner.query(`ALTER TABLE "transactions" DROP COLUMN "token"`);
        await queryRunner.query(`DROP TYPE "public"."transactions_token_enum"`);
    }

}
