import { MigrationInterface, QueryRunner } from "typeorm";

export class Migration1698300110206 implements MigrationInterface {
    name = 'Migration1698300110206'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TYPE "public"."teams_campaign_enum" AS ENUM('', 'UnicornUSF2023')`);
        await queryRunner.query(`ALTER TABLE "teams" ADD "campaign" "public"."teams_campaign_enum" NOT NULL DEFAULT ''`);
        await queryRunner.query(`CREATE TYPE "public"."users_campaign_enum" AS ENUM('', 'UnicornUSF2023')`);
        await queryRunner.query(`ALTER TABLE "users" ADD "campaign" "public"."users_campaign_enum" NOT NULL DEFAULT ''`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "campaign"`);
        await queryRunner.query(`DROP TYPE "public"."users_campaign_enum"`);
        await queryRunner.query(`ALTER TABLE "teams" DROP COLUMN "campaign"`);
        await queryRunner.query(`DROP TYPE "public"."teams_campaign_enum"`);
    }

}
