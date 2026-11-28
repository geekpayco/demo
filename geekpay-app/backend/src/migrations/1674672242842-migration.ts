import { MigrationInterface, QueryRunner } from "typeorm";

export class migration1674672242842 implements MigrationInterface {
    name = 'migration1674672242842'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TYPE "public"."transactions_contract_enum" RENAME TO "transactions_contract_enum_old"`);
        await queryRunner.query(`CREATE TYPE "public"."transactions_contract_enum" AS ENUM('v0.geekpay.near', 'geekpayv0.testnet', '0xAdFCfcc6C0BD5A7b37c7502C40Dde7235ccedce8')`);
        await queryRunner.query(`ALTER TABLE "transactions" ALTER COLUMN "contract" TYPE "public"."transactions_contract_enum" USING "contract"::"text"::"public"."transactions_contract_enum"`);
        await queryRunner.query(`DROP TYPE "public"."transactions_contract_enum_old"`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TYPE "public"."transactions_contract_enum_old" AS ENUM('v0.geekpay.near', 'dev-1670847988446-55254681872509', '0x8b3b821748701Fc25357698a3d13d1ABa9619516')`);
        await queryRunner.query(`ALTER TABLE "transactions" ALTER COLUMN "contract" TYPE "public"."transactions_contract_enum_old" USING "contract"::"text"::"public"."transactions_contract_enum_old"`);
        await queryRunner.query(`DROP TYPE "public"."transactions_contract_enum"`);
        await queryRunner.query(`ALTER TYPE "public"."transactions_contract_enum_old" RENAME TO "transactions_contract_enum"`);
    }

}
