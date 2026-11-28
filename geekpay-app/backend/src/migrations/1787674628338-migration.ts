import { MigrationInterface, QueryRunner } from "typeorm";

export class Migration1787674628338 implements MigrationInterface {
    name = 'Migration1787674628338'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TYPE "public"."near_intents_purpose_enum" AS ENUM('PAYMENT', 'WITHDRAWAL', 'USER_SWAP')`);
        await queryRunner.query(`ALTER TABLE "near_intents" ADD "purpose" "public"."near_intents_purpose_enum" NOT NULL DEFAULT 'PAYMENT'`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "near_intents" DROP COLUMN "purpose"`);
        await queryRunner.query(`DROP TYPE "public"."near_intents_purpose_enum"`);
    }

}
