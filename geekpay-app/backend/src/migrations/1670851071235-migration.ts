import { type MigrationInterface, type QueryRunner } from 'typeorm';

export class migration1670851071235 implements MigrationInterface {
  name = 'migration1670851071235';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE "contractors" ADD "otp_ascii" character varying');
    await queryRunner.query('ALTER TABLE "contractors" ADD "otp_hex" character varying');
    await queryRunner.query('ALTER TABLE "contractors" ADD "otp_base32" character varying');
    await queryRunner.query('ALTER TABLE "contractors" ADD "otp_auth_url" character varying');
    await queryRunner.query('ALTER TABLE "companies" ADD "otp_ascii" character varying');
    await queryRunner.query('ALTER TABLE "companies" ADD "otp_hex" character varying');
    await queryRunner.query('ALTER TABLE "companies" ADD "otp_base32" character varying');
    await queryRunner.query('ALTER TABLE "companies" ADD "otp_auth_url" character varying');
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE "companies" DROP COLUMN "otp_auth_url"');
    await queryRunner.query('ALTER TABLE "companies" DROP COLUMN "otp_base32"');
    await queryRunner.query('ALTER TABLE "companies" DROP COLUMN "otp_hex"');
    await queryRunner.query('ALTER TABLE "companies" DROP COLUMN "otp_ascii"');
    await queryRunner.query('ALTER TABLE "contractors" DROP COLUMN "otp_auth_url"');
    await queryRunner.query('ALTER TABLE "contractors" DROP COLUMN "otp_base32"');
    await queryRunner.query('ALTER TABLE "contractors" DROP COLUMN "otp_hex"');
    await queryRunner.query('ALTER TABLE "contractors" DROP COLUMN "otp_ascii"');
  }
}
