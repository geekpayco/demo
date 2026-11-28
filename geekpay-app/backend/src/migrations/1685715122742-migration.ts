import { MigrationInterface, QueryRunner } from "typeorm";

export class migration1685715122742 implements MigrationInterface {
    name = 'migration1685715122742'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "invoices" ADD "archived_for_team" boolean NOT NULL DEFAULT false`);
        await queryRunner.query(`ALTER TABLE "invoices" ADD "archived_for_receiver" boolean NOT NULL DEFAULT false`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "invoices" DROP COLUMN "archived_for_receiver"`);
        await queryRunner.query(`ALTER TABLE "invoices" DROP COLUMN "archived_for_team"`);
    }

}
