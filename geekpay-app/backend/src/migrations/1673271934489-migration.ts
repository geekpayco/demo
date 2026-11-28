import { MigrationInterface, QueryRunner } from "typeorm";

export class migration1673271934489 implements MigrationInterface {
    name = 'migration1673271934489'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TYPE "public"."teams_protocol_enum" AS ENUM('near', 'eth')`);
        await queryRunner.query(`ALTER TABLE "teams" ADD "protocol" "public"."teams_protocol_enum" NOT NULL DEFAULT 'near'`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "teams" DROP COLUMN "protocol"`);
        await queryRunner.query(`DROP TYPE "public"."teams_protocol_enum"`);
    }

}
