import { type MigrationInterface, type QueryRunner } from 'typeorm';

export class migration1670387343700 implements MigrationInterface {
  name = 'migration1670387343700';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE "companies" ADD "is_welcome_discarded" boolean NOT NULL DEFAULT false');
    await queryRunner.query('ALTER TABLE "contractors" ADD "is_welcome_discarded" boolean NOT NULL DEFAULT false');
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE "contractors" DROP COLUMN "is_welcome_discarded"');
    await queryRunner.query('ALTER TABLE "companies" DROP COLUMN "is_welcome_discarded"');
  }
}
