import { MigrationInterface, QueryRunner } from "typeorm";

export class migration1683614840808 implements MigrationInterface {
    name = 'migration1683614840808'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TYPE "public"."team_subscription_changelog_type_enum" AS ENUM('updated')`);
        await queryRunner.query(`CREATE TYPE "public"."team_subscription_changelog_subscription_enum" AS ENUM('escrow', 'direct')`);
        await queryRunner.query(`CREATE TABLE "team_subscription_changelog" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), "type" "public"."team_subscription_changelog_type_enum" NOT NULL, "subscription" "public"."team_subscription_changelog_subscription_enum" NOT NULL, "userId" uuid, "teamId" uuid, CONSTRAINT "PK_eff8b127130926a39b6c819d3d7" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TYPE "public"."teams_subscription_enum" AS ENUM('escrow', 'direct')`);
        await queryRunner.query(`ALTER TABLE "teams" ADD "subscription" "public"."teams_subscription_enum" NOT NULL DEFAULT 'escrow'`);
        await queryRunner.query(`ALTER TABLE "team_subscription_changelog" ADD CONSTRAINT "FK_fde252e3eeab32168311465fe4b" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "team_subscription_changelog" ADD CONSTRAINT "FK_40b7b5eba6d73c955f7470756b9" FOREIGN KEY ("teamId") REFERENCES "teams"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "team_subscription_changelog" DROP CONSTRAINT "FK_40b7b5eba6d73c955f7470756b9"`);
        await queryRunner.query(`ALTER TABLE "team_subscription_changelog" DROP CONSTRAINT "FK_fde252e3eeab32168311465fe4b"`);
        await queryRunner.query(`ALTER TABLE "teams" DROP COLUMN "subscription"`);
        await queryRunner.query(`DROP TYPE "public"."teams_subscription_enum"`);
        await queryRunner.query(`DROP TABLE "team_subscription_changelog"`);
        await queryRunner.query(`DROP TYPE "public"."team_subscription_changelog_subscription_enum"`);
        await queryRunner.query(`DROP TYPE "public"."team_subscription_changelog_type_enum"`);
    }

}
