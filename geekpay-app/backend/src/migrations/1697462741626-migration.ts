import { MigrationInterface, QueryRunner } from "typeorm";

export class Migration1697462741626 implements MigrationInterface {
  name = 'Migration1697462741626'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TYPE "public"."team_subscription_changelog_subscription_enum" RENAME TO "team_subscription_changelog_subscription_enum_old"`);
    await queryRunner.query(`CREATE TYPE "public"."team_subscription_changelog_subscription_enum" AS ENUM('escrow', 'direct', 'solo', 'team')`);
    await queryRunner.query(`ALTER TABLE "team_subscription_changelog" ALTER COLUMN "subscription" TYPE "public"."team_subscription_changelog_subscription_enum" USING "subscription"::"text"::"public"."team_subscription_changelog_subscription_enum"`);
    await queryRunner.query(`DROP TYPE "public"."team_subscription_changelog_subscription_enum_old"`);
    await queryRunner.query(`ALTER TYPE "public"."teams_subscription_enum" RENAME TO "teams_subscription_enum_old"`);
    await queryRunner.query(`CREATE TYPE "public"."teams_subscription_enum" AS ENUM('escrow', 'direct', 'solo', 'team')`);
    await queryRunner.query(`ALTER TABLE "teams"
        ALTER COLUMN "subscription" DROP DEFAULT`);
    await queryRunner.query(`ALTER TABLE "teams" ALTER COLUMN "subscription" TYPE "public"."teams_subscription_enum" USING "subscription"::"text"::"public"."teams_subscription_enum"`);
    await queryRunner.query(`ALTER TABLE "teams"
        ALTER COLUMN "subscription" SET DEFAULT 'team'`);
    await queryRunner.query(`DROP TYPE "public"."teams_subscription_enum_old"`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE TYPE "public"."teams_subscription_enum_old" AS ENUM('escrow', 'direct')`);
    await queryRunner.query(`ALTER TABLE "teams"
        ALTER COLUMN "subscription" DROP DEFAULT`);
    await queryRunner.query(`ALTER TABLE "teams" ALTER COLUMN "subscription" TYPE "public"."teams_subscription_enum_old" USING "subscription"::"text"::"public"."teams_subscription_enum_old"`);
    await queryRunner.query(`ALTER TABLE "teams"
        ALTER COLUMN "subscription" SET DEFAULT 'escrow'`);
    await queryRunner.query(`DROP TYPE "public"."teams_subscription_enum"`);
    await queryRunner.query(`ALTER TYPE "public"."teams_subscription_enum_old" RENAME TO "teams_subscription_enum"`);
    await queryRunner.query(`CREATE TYPE "public"."team_subscription_changelog_subscription_enum_old" AS ENUM('escrow', 'direct')`);
    await queryRunner.query(`ALTER TABLE "team_subscription_changelog" ALTER COLUMN "subscription" TYPE "public"."team_subscription_changelog_subscription_enum_old" USING "subscription"::"text"::"public"."team_subscription_changelog_subscription_enum_old"`);
    await queryRunner.query(`DROP TYPE "public"."team_subscription_changelog_subscription_enum"`);
    await queryRunner.query(`ALTER TYPE "public"."team_subscription_changelog_subscription_enum_old" RENAME TO "team_subscription_changelog_subscription_enum"`);
  }

}
