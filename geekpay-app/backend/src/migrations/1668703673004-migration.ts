import { type MigrationInterface, type QueryRunner } from 'typeorm';

export class migration1668703673004 implements MigrationInterface {
  name = 'migration1668703673004';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE "invoices" DROP COLUMN "total_amount"');
    await queryRunner.query('ALTER TABLE "invoices" ADD "total_amount" numeric NOT NULL DEFAULT \'0\'');
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE "invoices" DROP COLUMN "total_amount"');
    await queryRunner.query('ALTER TABLE "invoices" ADD "total_amount" integer NOT NULL DEFAULT \'0\'');
  }
}
