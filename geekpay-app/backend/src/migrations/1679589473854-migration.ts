import { MigrationInterface, QueryRunner } from "typeorm";

export class migration1679589473854 implements MigrationInterface {
    name = 'migration1679589473854'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "teams" ADD "logo" character varying`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "teams" DROP COLUMN "logo"`);
    }

}
