import { MigrationInterface, QueryRunner } from "typeorm";

export class migration1673554257223 implements MigrationInterface {
    name = 'migration1673554257223'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TYPE "public"."transactions_token_enum" RENAME TO "transactions_token_enum_old"`);
        await queryRunner.query(`CREATE TYPE "public"."transactions_token_enum" AS ENUM('dac17f958d2ee523a2206206994597c13d831ec7.factory.bridge.near', 'usdt.fakes.testnet', 'a0b86991c6218b36c1d19d4a2e9eb0ce3606eb48.factory.bridge.near', 'usdc.fakes.testnet', 'wrap.testnet', 'wrap.near', 'eth')`);
        await queryRunner.query(`ALTER TABLE "transactions" ALTER COLUMN "token" DROP DEFAULT`);
        await queryRunner.query(`ALTER TABLE "transactions" ALTER COLUMN "token" TYPE "public"."transactions_token_enum" USING "token"::"text"::"public"."transactions_token_enum"`);
        await queryRunner.query(`ALTER TABLE "transactions" ALTER COLUMN "token" SET DEFAULT 'dac17f958d2ee523a2206206994597c13d831ec7.factory.bridge.near'`);
        await queryRunner.query(`DROP TYPE "public"."transactions_token_enum_old"`);
        await queryRunner.query(`ALTER TYPE "public"."invoices_token_enum" RENAME TO "invoices_token_enum_old"`);
        await queryRunner.query(`CREATE TYPE "public"."invoices_token_enum" AS ENUM('dac17f958d2ee523a2206206994597c13d831ec7.factory.bridge.near', 'usdt.fakes.testnet', 'a0b86991c6218b36c1d19d4a2e9eb0ce3606eb48.factory.bridge.near', 'usdc.fakes.testnet', 'wrap.testnet', 'wrap.near', 'eth')`);
        await queryRunner.query(`ALTER TABLE "invoices" ALTER COLUMN "token" DROP DEFAULT`);
        await queryRunner.query(`ALTER TABLE "invoices" ALTER COLUMN "token" TYPE "public"."invoices_token_enum" USING "token"::"text"::"public"."invoices_token_enum"`);
        await queryRunner.query(`ALTER TABLE "invoices" ALTER COLUMN "token" SET DEFAULT 'dac17f958d2ee523a2206206994597c13d831ec7.factory.bridge.near'`);
        await queryRunner.query(`DROP TYPE "public"."invoices_token_enum_old"`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TYPE "public"."invoices_token_enum_old" AS ENUM('dac17f958d2ee523a2206206994597c13d831ec7.factory.bridge.near', 'usdt.fakes.testnet', 'a0b86991c6218b36c1d19d4a2e9eb0ce3606eb48.factory.bridge.near', 'usdc.fakes.testnet', 'wrap.near', 'eth')`);
        await queryRunner.query(`ALTER TABLE "invoices" ALTER COLUMN "token" DROP DEFAULT`);
        await queryRunner.query(`ALTER TABLE "invoices" ALTER COLUMN "token" TYPE "public"."invoices_token_enum_old" USING "token"::"text"::"public"."invoices_token_enum_old"`);
        await queryRunner.query(`ALTER TABLE "invoices" ALTER COLUMN "token" SET DEFAULT 'dac17f958d2ee523a2206206994597c13d831ec7.factory.bridge.near'`);
        await queryRunner.query(`DROP TYPE "public"."invoices_token_enum"`);
        await queryRunner.query(`ALTER TYPE "public"."invoices_token_enum_old" RENAME TO "invoices_token_enum"`);
        await queryRunner.query(`CREATE TYPE "public"."transactions_token_enum_old" AS ENUM('dac17f958d2ee523a2206206994597c13d831ec7.factory.bridge.near', 'usdt.fakes.testnet', 'a0b86991c6218b36c1d19d4a2e9eb0ce3606eb48.factory.bridge.near', 'usdc.fakes.testnet', 'wrap.near', 'eth')`);
        await queryRunner.query(`ALTER TABLE "transactions" ALTER COLUMN "token" DROP DEFAULT`);
        await queryRunner.query(`ALTER TABLE "transactions" ALTER COLUMN "token" TYPE "public"."transactions_token_enum_old" USING "token"::"text"::"public"."transactions_token_enum_old"`);
        await queryRunner.query(`ALTER TABLE "transactions" ALTER COLUMN "token" SET DEFAULT 'dac17f958d2ee523a2206206994597c13d831ec7.factory.bridge.near'`);
        await queryRunner.query(`DROP TYPE "public"."transactions_token_enum"`);
        await queryRunner.query(`ALTER TYPE "public"."transactions_token_enum_old" RENAME TO "transactions_token_enum"`);
    }

}
