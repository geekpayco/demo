import { MigrationInterface, QueryRunner } from "typeorm";

export class migration1685442765990 implements MigrationInterface {
    name = 'migration1685442765990'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "teams" DROP COLUMN "protocol"`);
        await queryRunner.query(`DROP TYPE "public"."teams_protocol_enum"`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TYPE "public"."teams_protocol_enum" AS ENUM('bsc', 'eth', 'near', 'polygon', 'tron')`);
        await queryRunner.query(`ALTER TABLE "teams" ADD "protocol" "public"."teams_protocol_enum" NOT NULL DEFAULT 'near'`);
    }

}
