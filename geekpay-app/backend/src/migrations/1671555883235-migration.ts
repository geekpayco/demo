import { type MigrationInterface, type QueryRunner } from 'typeorm';

export class migration1671555883235 implements MigrationInterface {
  name = 'migration1671555883235';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('CREATE TYPE "public"."invoices_status_enum" AS ENUM(\'draft\', \'readyToPay\', \'paid\', \'closed\')');
    await queryRunner.query('ALTER TABLE "invoices" ALTER COLUMN "status" TYPE "public"."invoices_status_enum" USING "status"::"public"."invoices_status_enum"');
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE "invoices" ALTER COLUMN "status" TYPE character varying');
    await queryRunner.query('DROP TYPE "public"."invoices_status_enum"');
  }
}
