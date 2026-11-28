import { MigrationInterface, QueryRunner } from "typeorm";

export class migration1675104241407 implements MigrationInterface {
    name = 'migration1675104241407'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TYPE "public"."transactions_contract_enum" RENAME TO "transactions_contract_enum_old"`);
        await queryRunner.query(`CREATE TYPE "public"."transactions_contract_enum" AS ENUM('v0.geekpay.near', 'geekpayv0.testnet', '0x1593F9731AF9EbCA1837B4aDd761486e2C5191bd', '0x932B19331567bdc92a1FCa7b0523d708D1Ba6612')`);
        await queryRunner.query(`ALTER TABLE "transactions" ALTER COLUMN "contract" TYPE "public"."transactions_contract_enum" USING "contract"::"text"::"public"."transactions_contract_enum"`);
        await queryRunner.query(`DROP TYPE "public"."transactions_contract_enum_old"`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TYPE "public"."transactions_contract_enum_old" AS ENUM('v0.geekpay.near', 'geekpayv0.testnet', '0xAdFCfcc6C0BD5A7b37c7502C40Dde7235ccedce8', '0x932B19331567bdc92a1FCa7b0523d708D1Ba6612')`);
        await queryRunner.query(`ALTER TABLE "transactions" ALTER COLUMN "contract" TYPE "public"."transactions_contract_enum_old" USING "contract"::"text"::"public"."transactions_contract_enum_old"`);
        await queryRunner.query(`DROP TYPE "public"."transactions_contract_enum"`);
        await queryRunner.query(`ALTER TYPE "public"."transactions_contract_enum_old" RENAME TO "transactions_contract_enum"`);
    }

}
