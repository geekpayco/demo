import { type MigrationInterface, type QueryRunner } from 'typeorm';

export class migration1668529123664 implements MigrationInterface {
  name = 'migration1668529123664';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE "companies" ALTER COLUMN "account_id" DROP NOT NULL');
    await queryRunner.query('ALTER TABLE "contractors" ALTER COLUMN "account_id" DROP NOT NULL');
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE "contractors" ALTER COLUMN "account_id" SET NOT NULL');
    await queryRunner.query('ALTER TABLE "companies" ALTER COLUMN "account_id" SET NOT NULL');
  }
}
