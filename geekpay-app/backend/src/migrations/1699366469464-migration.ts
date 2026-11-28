import { MigrationInterface, QueryRunner } from "typeorm";

export class Migration1699366469464 implements MigrationInterface {
    name = 'Migration1699366469464'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "wallets" ADD "isActive" boolean NOT NULL DEFAULT true`);
        await queryRunner.query(`CREATE TYPE "public"."wallets_transactionrole_enum" AS ENUM('both', 'send', 'receive')`);
        await queryRunner.query(`ALTER TABLE "wallets" ADD "transactionRole" "public"."wallets_transactionrole_enum" NOT NULL DEFAULT 'both'`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "wallets" DROP COLUMN "transactionRole"`);
        await queryRunner.query(`DROP TYPE "public"."wallets_transactionrole_enum"`);
        await queryRunner.query(`ALTER TABLE "wallets" DROP COLUMN "isActive"`);
    }

}
