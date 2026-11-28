import { MigrationInterface, QueryRunner } from "typeorm";

export class migration1675272989310 implements MigrationInterface {
    name = 'migration1675272989310'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TYPE "public"."wallets_approvedtokensforwithdraw_enum" AS ENUM('dac17f958d2ee523a2206206994597c13d831ec7.factory.bridge.near', 'usdt.fakes.testnet', 'a0b86991c6218b36c1d19d4a2e9eb0ce3606eb48.factory.bridge.near', 'usdc.fakes.testnet', 'wrap.testnet', 'wrap.near', '0xc3A31906AFAbd531A9481737025A5e1Ef77497DD', '0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2', '0xE18C8033Ac659863d73BAb92FdD3B75e8B4aef1f', '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48', '0x39d5942A3c506B1B756c9D899aF073de1Ca8D44d', '0xdAC17F958D2ee523a2206206994597C13D831ec7', '0x2Bf15E6806AE623D1B1e6d52aC2A7A1B22341565', '0x4Fabb145d64652a948d72533023f6E7A623C7C53')`);
        await queryRunner.query(`ALTER TABLE "wallets" ADD "approvedTokensForWithdraw" "public"."wallets_approvedtokensforwithdraw_enum" array NOT NULL DEFAULT '{}'`);
        await queryRunner.query(`ALTER TYPE "public"."transactions_contract_enum" RENAME TO "transactions_contract_enum_old"`);
        await queryRunner.query(`CREATE TYPE "public"."transactions_contract_enum" AS ENUM('v0.geekpay.near', 'geekpayv0.testnet', '0x2a56AD5A053A93DbD692c58B49E24d0808bE33a8', '0xAD2331c97801b3e907bF8a9b113ac772D0c68827')`);
        await queryRunner.query(`ALTER TABLE "transactions" ALTER COLUMN "contract" TYPE "public"."transactions_contract_enum" USING "contract"::"text"::"public"."transactions_contract_enum"`);
        await queryRunner.query(`DROP TYPE "public"."transactions_contract_enum_old"`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TYPE "public"."transactions_contract_enum_old" AS ENUM('v0.geekpay.near', 'geekpayv0.testnet', '0x2a56AD5A053A93DbD692c58B49E24d0808bE33a8', '0x932B19331567bdc92a1FCa7b0523d708D1Ba6612')`);
        await queryRunner.query(`ALTER TABLE "transactions" ALTER COLUMN "contract" TYPE "public"."transactions_contract_enum_old" USING "contract"::"text"::"public"."transactions_contract_enum_old"`);
        await queryRunner.query(`DROP TYPE "public"."transactions_contract_enum"`);
        await queryRunner.query(`ALTER TYPE "public"."transactions_contract_enum_old" RENAME TO "transactions_contract_enum"`);
        await queryRunner.query(`ALTER TABLE "wallets" DROP COLUMN "approvedTokensForWithdraw"`);
        await queryRunner.query(`DROP TYPE "public"."wallets_approvedtokensforwithdraw_enum"`);
    }

}
