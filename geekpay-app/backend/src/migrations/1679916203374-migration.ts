import { MigrationInterface, QueryRunner } from "typeorm";

export class migration1679916203374 implements MigrationInterface {
    name = 'migration1679916203374'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "users" ADD "address" character varying`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "address"`);
    }

}
