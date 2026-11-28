import { MigrationInterface, QueryRunner } from "typeorm";

export class migration1672215346839 implements MigrationInterface {
    name = 'migration1672215346839'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TYPE "public"."transactions_wallet_enum" AS ENUM('Unknown Wallet', 'Near Wallet', 'Sender Wallet', 'Ledger Wallet')`);
        await queryRunner.query(`ALTER TABLE "transactions" ADD "wallet" "public"."transactions_wallet_enum" NOT NULL DEFAULT 'Near Wallet'`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "transactions" DROP COLUMN "wallet"`);
        await queryRunner.query(`DROP TYPE "public"."transactions_wallet_enum"`);
    }

}
