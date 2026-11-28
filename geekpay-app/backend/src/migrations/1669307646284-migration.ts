import { type MigrationInterface, type QueryRunner } from 'typeorm';

export class migration1669307646284 implements MigrationInterface {
  name = 'migration1669307646284';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE "companies" DROP CONSTRAINT "UQ_59caaf4ca872d0014267d036627"');
    await queryRunner.query('ALTER TABLE "contractors" DROP CONSTRAINT "UQ_947e0bb38506bbe52c399cdefab"');
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE "contractors" ADD CONSTRAINT "UQ_947e0bb38506bbe52c399cdefab" UNIQUE ("account_id")');
    await queryRunner.query('ALTER TABLE "companies" ADD CONSTRAINT "UQ_59caaf4ca872d0014267d036627" UNIQUE ("account_id")');
  }
}
