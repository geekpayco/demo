import { MigrationInterface, QueryRunner } from "typeorm";

export class migration1674119263903 implements MigrationInterface {
    name = 'migration1674119263903'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TYPE "public"."transactions_token_enum" RENAME TO "transactions_token_enum_old"`);
        await queryRunner.query(`CREATE TYPE "public"."transactions_token_enum" AS ENUM('dac17f958d2ee523a2206206994597c13d831ec7.factory.bridge.near', 'usdt.fakes.testnet', 'a0b86991c6218b36c1d19d4a2e9eb0ce3606eb48.factory.bridge.near', 'usdc.fakes.testnet', 'wrap.testnet', 'wrap.near', '0xc3A31906AFAbd531A9481737025A5e1Ef77497DD', '0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2', '0xE18C8033Ac659863d73BAb92FdD3B75e8B4aef1f', '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48', '0x39d5942A3c506B1B756c9D899aF073de1Ca8D44d', '0xdAC17F958D2ee523a2206206994597C13D831ec7', '0x2Bf15E6806AE623D1B1e6d52aC2A7A1B22341565', '0x4Fabb145d64652a948d72533023f6E7A623C7C53')`);
        await queryRunner.query(`ALTER TABLE "transactions" ALTER COLUMN "token" DROP DEFAULT`);
        await queryRunner.query(`ALTER TABLE "transactions" ALTER COLUMN "token" TYPE "public"."transactions_token_enum" USING "token"::"text"::"public"."transactions_token_enum"`);
        await queryRunner.query(`ALTER TABLE "transactions" ALTER COLUMN "token" SET DEFAULT 'dac17f958d2ee523a2206206994597c13d831ec7.factory.bridge.near'`);
        await queryRunner.query(`DROP TYPE "public"."transactions_token_enum_old"`);
        await queryRunner.query(`ALTER TYPE "public"."invoices_token_enum" RENAME TO "invoices_token_enum_old"`);
        await queryRunner.query(`CREATE TYPE "public"."invoices_token_enum" AS ENUM('dac17f958d2ee523a2206206994597c13d831ec7.factory.bridge.near', 'usdt.fakes.testnet', 'a0b86991c6218b36c1d19d4a2e9eb0ce3606eb48.factory.bridge.near', 'usdc.fakes.testnet', 'wrap.testnet', 'wrap.near', '0xc3A31906AFAbd531A9481737025A5e1Ef77497DD', '0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2', '0xE18C8033Ac659863d73BAb92FdD3B75e8B4aef1f', '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48', '0x39d5942A3c506B1B756c9D899aF073de1Ca8D44d', '0xdAC17F958D2ee523a2206206994597C13D831ec7', '0x2Bf15E6806AE623D1B1e6d52aC2A7A1B22341565', '0x4Fabb145d64652a948d72533023f6E7A623C7C53')`);
        await queryRunner.query(`ALTER TABLE "invoices" ALTER COLUMN "token" DROP DEFAULT`);
        await queryRunner.query(`ALTER TABLE "invoices" ALTER COLUMN "token" TYPE "public"."invoices_token_enum" USING "token"::"text"::"public"."invoices_token_enum"`);
        await queryRunner.query(`ALTER TABLE "invoices" ALTER COLUMN "token" SET DEFAULT 'dac17f958d2ee523a2206206994597c13d831ec7.factory.bridge.near'`);
        await queryRunner.query(`DROP TYPE "public"."invoices_token_enum_old"`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TYPE "public"."invoices_token_enum_old" AS ENUM('0x050198f6c46c3889CF387f0622409cf86B640948', '0x091039379e41c083b18bD7F2bf8A95D294fD31ca', '0x39d5942A3c506B1B756c9D899aF073de1Ca8D44d', '0x4Fabb145d64652a948d72533023f6E7A623C7C53', '0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2', '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48', '0xa7dda978bf560Dfc7c0E56c516AF5024d285848B', '0xdAC17F958D2ee523a2206206994597C13D831ec7', 'a0b86991c6218b36c1d19d4a2e9eb0ce3606eb48.factory.bridge.near', 'dac17f958d2ee523a2206206994597c13d831ec7.factory.bridge.near', 'usdc.fakes.testnet', 'usdt.fakes.testnet', 'wrap.near', 'wrap.testnet')`);
        await queryRunner.query(`ALTER TABLE "invoices" ALTER COLUMN "token" DROP DEFAULT`);
        await queryRunner.query(`ALTER TABLE "invoices" ALTER COLUMN "token" TYPE "public"."invoices_token_enum_old" USING "token"::"text"::"public"."invoices_token_enum_old"`);
        await queryRunner.query(`ALTER TABLE "invoices" ALTER COLUMN "token" SET DEFAULT 'dac17f958d2ee523a2206206994597c13d831ec7.factory.bridge.near'`);
        await queryRunner.query(`DROP TYPE "public"."invoices_token_enum"`);
        await queryRunner.query(`ALTER TYPE "public"."invoices_token_enum_old" RENAME TO "invoices_token_enum"`);
        await queryRunner.query(`CREATE TYPE "public"."transactions_token_enum_old" AS ENUM('0x050198f6c46c3889CF387f0622409cf86B640948', '0x091039379e41c083b18bD7F2bf8A95D294fD31ca', '0x39d5942A3c506B1B756c9D899aF073de1Ca8D44d', '0x4Fabb145d64652a948d72533023f6E7A623C7C53', '0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2', '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48', '0xa7dda978bf560Dfc7c0E56c516AF5024d285848B', '0xdAC17F958D2ee523a2206206994597C13D831ec7', 'a0b86991c6218b36c1d19d4a2e9eb0ce3606eb48.factory.bridge.near', 'dac17f958d2ee523a2206206994597c13d831ec7.factory.bridge.near', 'usdc.fakes.testnet', 'usdt.fakes.testnet', 'wrap.near', 'wrap.testnet')`);
        await queryRunner.query(`ALTER TABLE "transactions" ALTER COLUMN "token" DROP DEFAULT`);
        await queryRunner.query(`ALTER TABLE "transactions" ALTER COLUMN "token" TYPE "public"."transactions_token_enum_old" USING "token"::"text"::"public"."transactions_token_enum_old"`);
        await queryRunner.query(`ALTER TABLE "transactions" ALTER COLUMN "token" SET DEFAULT 'dac17f958d2ee523a2206206994597c13d831ec7.factory.bridge.near'`);
        await queryRunner.query(`DROP TYPE "public"."transactions_token_enum"`);
        await queryRunner.query(`ALTER TYPE "public"."transactions_token_enum_old" RENAME TO "transactions_token_enum"`);
    }

}
