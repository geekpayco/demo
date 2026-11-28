import { MigrationInterface, QueryRunner } from "typeorm";

export class Migration1787856213875 implements MigrationInterface {
    name = 'Migration1787856213875'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TYPE "public"."near_intents_status_enum" ADD VALUE 'ABANDONED'`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TYPE "public"."near_intents_status_enum_old" AS ENUM('PENDING_DEPOSIT', 'KNOWN_DEPOSIT_TX', 'PROCESSING', 'SUCCESS', 'INCOMPLETE_DEPOSIT', 'REFUNDED', 'FAILED', 'UNKNOWN')`);
        await queryRunner.query(`ALTER TABLE "near_intents" ALTER COLUMN "status" TYPE "public"."near_intents_status_enum_old" USING "status"::"text"::"public"."near_intents_status_enum_old"`);
        await queryRunner.query(`DROP TYPE "public"."near_intents_status_enum"`);
        await queryRunner.query(`ALTER TYPE "public"."near_intents_status_enum_old" RENAME TO "near_intents_status_enum"`);
    }

}
