import { MigrationInterface, QueryRunner } from "typeorm";

export class migration1684416633737 implements MigrationInterface {
    name = 'migration1684416633737'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TYPE "public"."transactions_wallet_enum" RENAME TO "transactions_wallet_enum_old"`);
        await queryRunner.query(`CREATE TYPE "public"."transactions_wallet_enum" AS ENUM('Unknown Wallet', 'Near Wallet', 'Sender Wallet', 'Ledger Wallet', 'MetaMask Wallet', 'TronLink Wallet', 'Binance Wallet')`);
        await queryRunner.query(`ALTER TABLE "transactions" ALTER COLUMN "wallet" DROP DEFAULT`);
        await queryRunner.query(`ALTER TABLE "transactions" ALTER COLUMN "wallet" TYPE "public"."transactions_wallet_enum" USING "wallet"::"text"::"public"."transactions_wallet_enum"`);
        await queryRunner.query(`ALTER TABLE "transactions" ALTER COLUMN "wallet" SET DEFAULT 'Near Wallet'`);
        await queryRunner.query(`DROP TYPE "public"."transactions_wallet_enum_old"`);
        await queryRunner.query(`ALTER TYPE "public"."wallets_type_enum" RENAME TO "wallets_type_enum_old"`);
        await queryRunner.query(`CREATE TYPE "public"."wallets_type_enum" AS ENUM('Unknown Wallet', 'Near Wallet', 'Sender Wallet', 'Ledger Wallet', 'MetaMask Wallet', 'TronLink Wallet', 'Binance Wallet')`);
        await queryRunner.query(`ALTER TABLE "wallets" ALTER COLUMN "type" DROP DEFAULT`);
        await queryRunner.query(`ALTER TABLE "wallets" ALTER COLUMN "type" TYPE "public"."wallets_type_enum" USING "type"::"text"::"public"."wallets_type_enum"`);
        await queryRunner.query(`ALTER TABLE "wallets" ALTER COLUMN "type" SET DEFAULT 'Near Wallet'`);
        await queryRunner.query(`DROP TYPE "public"."wallets_type_enum_old"`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TYPE "public"."wallets_type_enum_old" AS ENUM('Ledger Wallet', 'MetaMask Wallet', 'Near Wallet', 'Sender Wallet', 'TronLink Wallet', 'Unknown Wallet')`);
        await queryRunner.query(`ALTER TABLE "wallets" ALTER COLUMN "type" DROP DEFAULT`);
        await queryRunner.query(`ALTER TABLE "wallets" ALTER COLUMN "type" TYPE "public"."wallets_type_enum_old" USING "type"::"text"::"public"."wallets_type_enum_old"`);
        await queryRunner.query(`ALTER TABLE "wallets" ALTER COLUMN "type" SET DEFAULT 'Near Wallet'`);
        await queryRunner.query(`DROP TYPE "public"."wallets_type_enum"`);
        await queryRunner.query(`ALTER TYPE "public"."wallets_type_enum_old" RENAME TO "wallets_type_enum"`);
        await queryRunner.query(`CREATE TYPE "public"."transactions_wallet_enum_old" AS ENUM('Ledger Wallet', 'MetaMask Wallet', 'Near Wallet', 'Sender Wallet', 'TronLink Wallet', 'Unknown Wallet')`);
        await queryRunner.query(`ALTER TABLE "transactions" ALTER COLUMN "wallet" DROP DEFAULT`);
        await queryRunner.query(`ALTER TABLE "transactions" ALTER COLUMN "wallet" TYPE "public"."transactions_wallet_enum_old" USING "wallet"::"text"::"public"."transactions_wallet_enum_old"`);
        await queryRunner.query(`ALTER TABLE "transactions" ALTER COLUMN "wallet" SET DEFAULT 'Near Wallet'`);
        await queryRunner.query(`DROP TYPE "public"."transactions_wallet_enum"`);
        await queryRunner.query(`ALTER TYPE "public"."transactions_wallet_enum_old" RENAME TO "transactions_wallet_enum"`);
    }

}
