import { MigrationInterface, QueryRunner } from "typeorm";

export class Migration1710247115565 implements MigrationInterface {
    name = 'Migration1710247115565'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TYPE "public"."teams_contract_fee_percent_enum" RENAME TO "teams_contract_fee_percent_enum_old"`);
        await queryRunner.query(`CREATE TYPE "public"."teams_contract_fee_percent_enum" AS ENUM('0', '0.1', '1')`);
        await queryRunner.query(`ALTER TABLE "teams" ALTER COLUMN "contract_fee_percent" DROP DEFAULT`);
        await queryRunner.query(`ALTER TABLE "teams" ALTER COLUMN "contract_fee_percent" TYPE "public"."teams_contract_fee_percent_enum" USING "contract_fee_percent"::"text"::"public"."teams_contract_fee_percent_enum"`);
        await queryRunner.query(`ALTER TABLE "teams" ALTER COLUMN "contract_fee_percent" SET DEFAULT '0'`);
        await queryRunner.query(`DROP TYPE "public"."teams_contract_fee_percent_enum_old"`);
        await queryRunner.query(`ALTER TYPE "public"."contracts_fee_percent_enum" RENAME TO "contracts_fee_percent_enum_old"`);
        await queryRunner.query(`CREATE TYPE "public"."contracts_fee_percent_enum" AS ENUM('0', '0.1', '1')`);
        await queryRunner.query(`ALTER TABLE "contracts" ALTER COLUMN "fee_percent" DROP DEFAULT`);
        await queryRunner.query(`ALTER TABLE "contracts" ALTER COLUMN "fee_percent" TYPE "public"."contracts_fee_percent_enum" USING "fee_percent"::"text"::"public"."contracts_fee_percent_enum"`);
        await queryRunner.query(`ALTER TABLE "contracts" ALTER COLUMN "fee_percent" SET DEFAULT '0'`);
        await queryRunner.query(`DROP TYPE "public"."contracts_fee_percent_enum_old"`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TYPE "public"."contracts_fee_percent_enum_old" AS ENUM('0.1', '1')`);
        await queryRunner.query(`ALTER TABLE "contracts" ALTER COLUMN "fee_percent" DROP DEFAULT`);
        await queryRunner.query(`ALTER TABLE "contracts" ALTER COLUMN "fee_percent" TYPE "public"."contracts_fee_percent_enum_old" USING "fee_percent"::"text"::"public"."contracts_fee_percent_enum_old"`);
        await queryRunner.query(`ALTER TABLE "contracts" ALTER COLUMN "fee_percent" SET DEFAULT '0.1'`);
        await queryRunner.query(`DROP TYPE "public"."contracts_fee_percent_enum"`);
        await queryRunner.query(`ALTER TYPE "public"."contracts_fee_percent_enum_old" RENAME TO "contracts_fee_percent_enum"`);
        await queryRunner.query(`CREATE TYPE "public"."teams_contract_fee_percent_enum_old" AS ENUM('0.1', '1')`);
        await queryRunner.query(`ALTER TABLE "teams" ALTER COLUMN "contract_fee_percent" DROP DEFAULT`);
        await queryRunner.query(`ALTER TABLE "teams" ALTER COLUMN "contract_fee_percent" TYPE "public"."teams_contract_fee_percent_enum_old" USING "contract_fee_percent"::"text"::"public"."teams_contract_fee_percent_enum_old"`);
        await queryRunner.query(`ALTER TABLE "teams" ALTER COLUMN "contract_fee_percent" SET DEFAULT '1'`);
        await queryRunner.query(`DROP TYPE "public"."teams_contract_fee_percent_enum"`);
        await queryRunner.query(`ALTER TYPE "public"."teams_contract_fee_percent_enum_old" RENAME TO "teams_contract_fee_percent_enum"`);
    }

}
