import { MigrationInterface, QueryRunner } from "typeorm";

export class migration1676892296511 implements MigrationInterface {
    name = 'migration1676892296511'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TYPE "public"."wallets_protocol_enum" RENAME TO "wallets_protocol_enum_old"`);
        await queryRunner.query(`CREATE TYPE "public"."wallets_protocol_enum" AS ENUM('near', 'eth', 'tron')`);
        await queryRunner.query(`ALTER TABLE "wallets" ALTER COLUMN "protocol" TYPE "public"."wallets_protocol_enum" USING "protocol"::"text"::"public"."wallets_protocol_enum"`);
        await queryRunner.query(`DROP TYPE "public"."wallets_protocol_enum_old"`);
        await queryRunner.query(`ALTER TYPE "public"."transactions_protocol_enum" RENAME TO "transactions_protocol_enum_old"`);
        await queryRunner.query(`CREATE TYPE "public"."transactions_protocol_enum" AS ENUM('near', 'eth', 'tron')`);
        await queryRunner.query(`ALTER TABLE "transactions" ALTER COLUMN "protocol" TYPE "public"."transactions_protocol_enum" USING "protocol"::"text"::"public"."transactions_protocol_enum"`);
        await queryRunner.query(`DROP TYPE "public"."transactions_protocol_enum_old"`);
        await queryRunner.query(`ALTER TYPE "public"."teams_protocol_enum" RENAME TO "teams_protocol_enum_old"`);
        await queryRunner.query(`CREATE TYPE "public"."teams_protocol_enum" AS ENUM('near', 'eth', 'tron')`);
        await queryRunner.query(`ALTER TABLE "teams" ALTER COLUMN "protocol" DROP DEFAULT`);
        await queryRunner.query(`ALTER TABLE "teams" ALTER COLUMN "protocol" TYPE "public"."teams_protocol_enum" USING "protocol"::"text"::"public"."teams_protocol_enum"`);
        await queryRunner.query(`ALTER TABLE "teams" ALTER COLUMN "protocol" SET DEFAULT 'near'`);
        await queryRunner.query(`DROP TYPE "public"."teams_protocol_enum_old"`);
        await queryRunner.query(`ALTER TYPE "public"."users_protocol_enum" RENAME TO "users_protocol_enum_old"`);
        await queryRunner.query(`CREATE TYPE "public"."users_protocol_enum" AS ENUM('near', 'eth', 'tron')`);
        await queryRunner.query(`ALTER TABLE "users" ALTER COLUMN "protocol" DROP DEFAULT`);
        await queryRunner.query(`ALTER TABLE "users" ALTER COLUMN "protocol" TYPE "public"."users_protocol_enum" USING "protocol"::"text"::"public"."users_protocol_enum"`);
        await queryRunner.query(`ALTER TABLE "users" ALTER COLUMN "protocol" SET DEFAULT 'near'`);
        await queryRunner.query(`DROP TYPE "public"."users_protocol_enum_old"`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TYPE "public"."users_protocol_enum_old" AS ENUM('near', 'eth')`);
        await queryRunner.query(`ALTER TABLE "users" ALTER COLUMN "protocol" DROP DEFAULT`);
        await queryRunner.query(`ALTER TABLE "users" ALTER COLUMN "protocol" TYPE "public"."users_protocol_enum_old" USING "protocol"::"text"::"public"."users_protocol_enum_old"`);
        await queryRunner.query(`ALTER TABLE "users" ALTER COLUMN "protocol" SET DEFAULT 'near'`);
        await queryRunner.query(`DROP TYPE "public"."users_protocol_enum"`);
        await queryRunner.query(`ALTER TYPE "public"."users_protocol_enum_old" RENAME TO "users_protocol_enum"`);
        await queryRunner.query(`CREATE TYPE "public"."teams_protocol_enum_old" AS ENUM('near', 'eth')`);
        await queryRunner.query(`ALTER TABLE "teams" ALTER COLUMN "protocol" DROP DEFAULT`);
        await queryRunner.query(`ALTER TABLE "teams" ALTER COLUMN "protocol" TYPE "public"."teams_protocol_enum_old" USING "protocol"::"text"::"public"."teams_protocol_enum_old"`);
        await queryRunner.query(`ALTER TABLE "teams" ALTER COLUMN "protocol" SET DEFAULT 'near'`);
        await queryRunner.query(`DROP TYPE "public"."teams_protocol_enum"`);
        await queryRunner.query(`ALTER TYPE "public"."teams_protocol_enum_old" RENAME TO "teams_protocol_enum"`);
        await queryRunner.query(`CREATE TYPE "public"."transactions_protocol_enum_old" AS ENUM('near', 'eth')`);
        await queryRunner.query(`ALTER TABLE "transactions" ALTER COLUMN "protocol" TYPE "public"."transactions_protocol_enum_old" USING "protocol"::"text"::"public"."transactions_protocol_enum_old"`);
        await queryRunner.query(`DROP TYPE "public"."transactions_protocol_enum"`);
        await queryRunner.query(`ALTER TYPE "public"."transactions_protocol_enum_old" RENAME TO "transactions_protocol_enum"`);
        await queryRunner.query(`CREATE TYPE "public"."wallets_protocol_enum_old" AS ENUM('near', 'eth')`);
        await queryRunner.query(`ALTER TABLE "wallets" ALTER COLUMN "protocol" TYPE "public"."wallets_protocol_enum_old" USING "protocol"::"text"::"public"."wallets_protocol_enum_old"`);
        await queryRunner.query(`DROP TYPE "public"."wallets_protocol_enum"`);
        await queryRunner.query(`ALTER TYPE "public"."wallets_protocol_enum_old" RENAME TO "wallets_protocol_enum"`);
    }

}
