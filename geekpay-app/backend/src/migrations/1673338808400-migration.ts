import { MigrationInterface, QueryRunner } from "typeorm";

export class migration1673338808400 implements MigrationInterface {
    name = 'migration1673338808400'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TYPE "public"."wallets_type_enum" RENAME TO "wallets_type_enum_old"`);
        await queryRunner.query(`CREATE TYPE "public"."wallets_type_enum" AS ENUM('Unknown Wallet', 'Near Wallet', 'Sender Wallet', 'Ledger Wallet', 'MetaMask Wallet')`);
        await queryRunner.query(`ALTER TABLE "wallets" ALTER COLUMN "type" DROP DEFAULT`);
        await queryRunner.query(`ALTER TABLE "wallets" ALTER COLUMN "type" TYPE "public"."wallets_type_enum" USING "type"::"text"::"public"."wallets_type_enum"`);
        await queryRunner.query(`ALTER TABLE "wallets" ALTER COLUMN "type" SET DEFAULT 'Near Wallet'`);
        await queryRunner.query(`DROP TYPE "public"."wallets_type_enum_old"`);
        await queryRunner.query(`ALTER TYPE "public"."transactions_contract_enum" RENAME TO "transactions_contract_enum_old"`);
        await queryRunner.query(`CREATE TYPE "public"."transactions_contract_enum" AS ENUM('v0.geekpay.near', 'geekpayv0.testnet', '0x217d3e2847cc1ed118118c0c48b8243984b6e109')`);
        await queryRunner.query(`ALTER TABLE "transactions" ALTER COLUMN "contract" TYPE "public"."transactions_contract_enum" USING "contract"::"text"::"public"."transactions_contract_enum"`);
        await queryRunner.query(`DROP TYPE "public"."transactions_contract_enum_old"`);
        await queryRunner.query(`ALTER TYPE "public"."transactions_wallet_enum" RENAME TO "transactions_wallet_enum_old"`);
        await queryRunner.query(`CREATE TYPE "public"."transactions_wallet_enum" AS ENUM('Unknown Wallet', 'Near Wallet', 'Sender Wallet', 'Ledger Wallet', 'MetaMask Wallet')`);
        await queryRunner.query(`ALTER TABLE "transactions" ALTER COLUMN "wallet" DROP DEFAULT`);
        await queryRunner.query(`ALTER TABLE "transactions" ALTER COLUMN "wallet" TYPE "public"."transactions_wallet_enum" USING "wallet"::"text"::"public"."transactions_wallet_enum"`);
        await queryRunner.query(`ALTER TABLE "transactions" ALTER COLUMN "wallet" SET DEFAULT 'Near Wallet'`);
        await queryRunner.query(`DROP TYPE "public"."transactions_wallet_enum_old"`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TYPE "public"."transactions_wallet_enum_old" AS ENUM('Unknown Wallet', 'Near Wallet', 'Sender Wallet', 'Ledger Wallet')`);
        await queryRunner.query(`ALTER TABLE "transactions" ALTER COLUMN "wallet" DROP DEFAULT`);
        await queryRunner.query(`ALTER TABLE "transactions" ALTER COLUMN "wallet" TYPE "public"."transactions_wallet_enum_old" USING "wallet"::"text"::"public"."transactions_wallet_enum_old"`);
        await queryRunner.query(`ALTER TABLE "transactions" ALTER COLUMN "wallet" SET DEFAULT 'Near Wallet'`);
        await queryRunner.query(`DROP TYPE "public"."transactions_wallet_enum"`);
        await queryRunner.query(`ALTER TYPE "public"."transactions_wallet_enum_old" RENAME TO "transactions_wallet_enum"`);
        await queryRunner.query(`CREATE TYPE "public"."transactions_contract_enum_old" AS ENUM('v0.geekpay.near', 'geekpayv0.testnet')`);
        await queryRunner.query(`ALTER TABLE "transactions" ALTER COLUMN "contract" TYPE "public"."transactions_contract_enum_old" USING "contract"::"text"::"public"."transactions_contract_enum_old"`);
        await queryRunner.query(`DROP TYPE "public"."transactions_contract_enum"`);
        await queryRunner.query(`ALTER TYPE "public"."transactions_contract_enum_old" RENAME TO "transactions_contract_enum"`);
        await queryRunner.query(`CREATE TYPE "public"."wallets_type_enum_old" AS ENUM('Unknown Wallet', 'Near Wallet', 'Sender Wallet', 'Ledger Wallet')`);
        await queryRunner.query(`ALTER TABLE "wallets" ALTER COLUMN "type" DROP DEFAULT`);
        await queryRunner.query(`ALTER TABLE "wallets" ALTER COLUMN "type" TYPE "public"."wallets_type_enum_old" USING "type"::"text"::"public"."wallets_type_enum_old"`);
        await queryRunner.query(`ALTER TABLE "wallets" ALTER COLUMN "type" SET DEFAULT 'Near Wallet'`);
        await queryRunner.query(`DROP TYPE "public"."wallets_type_enum"`);
        await queryRunner.query(`ALTER TYPE "public"."wallets_type_enum_old" RENAME TO "wallets_type_enum"`);
    }

}
