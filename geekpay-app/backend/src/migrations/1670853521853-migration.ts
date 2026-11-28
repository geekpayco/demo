import { type MigrationInterface, type QueryRunner } from 'typeorm';

export class migration1670853521853 implements MigrationInterface {
  name = 'migration1670853521853';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE "companies" ADD "otp_enabled" boolean NOT NULL DEFAULT false');
    await queryRunner.query('ALTER TABLE "companies" ADD "otp_verified" boolean NOT NULL DEFAULT false');
    await queryRunner.query('ALTER TABLE "contractors" ADD "otp_enabled" boolean NOT NULL DEFAULT false');
    await queryRunner.query('ALTER TABLE "contractors" ADD "otp_verified" boolean NOT NULL DEFAULT false');
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE "contractors" DROP COLUMN "otp_verified"');
    await queryRunner.query('ALTER TABLE "contractors" DROP COLUMN "otp_enabled"');
    await queryRunner.query('ALTER TABLE "companies" DROP COLUMN "otp_verified"');
    await queryRunner.query('ALTER TABLE "companies" DROP COLUMN "otp_enabled"');
  }
}
