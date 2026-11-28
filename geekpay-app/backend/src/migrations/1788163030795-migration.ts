import { MigrationInterface, QueryRunner } from "typeorm";

export class Migration1788163030795 implements MigrationInterface {
    name = 'Migration1788163030795'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TYPE "public"."near_intents_purpose_enum" ADD VALUE 'REFUND'`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TYPE "public"."near_intents_purpose_enum_old" AS ENUM('PAYMENT', 'WITHDRAWAL', 'USER_SWAP')`);
        await queryRunner.query(`ALTER TABLE "near_intents" ALTER COLUMN "purpose" TYPE "public"."near_intents_purpose_enum_old" USING "purpose"::"text"::"public"."near_intents_purpose_enum_old"`);
        await queryRunner.query(`DROP TYPE "public"."near_intents_purpose_enum"`);
        await queryRunner.query(`ALTER TYPE "public"."near_intents_purpose_enum_old" RENAME TO "near_intents_purpose_enum"`);
    }

}
