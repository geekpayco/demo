import { MigrationInterface, QueryRunner } from "typeorm";

export class migration1686123131656 implements MigrationInterface {
    name = 'migration1686123131656'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TYPE "public"."invoices_status_enum" RENAME TO "invoices_status_enum_old"`);
        await queryRunner.query(`CREATE TYPE "public"."invoices_status_enum" AS ENUM('draft', 'pending', 'readyToPay', 'paid', 'inReview', 'closed', 'void')`);
        await queryRunner.query(`ALTER TABLE "invoices" ALTER COLUMN "status" TYPE "public"."invoices_status_enum" USING "status"::"text"::"public"."invoices_status_enum"`);
        await queryRunner.query(`DROP TYPE "public"."invoices_status_enum_old"`);
        await queryRunner.query(`ALTER TYPE "public"."invoice_changelog_status_enum" RENAME TO "invoice_changelog_status_enum_old"`);
        await queryRunner.query(`CREATE TYPE "public"."invoice_changelog_status_enum" AS ENUM('draft', 'pending', 'readyToPay', 'paid', 'inReview', 'closed', 'void')`);
        await queryRunner.query(`ALTER TABLE "invoice_changelog" ALTER COLUMN "status" TYPE "public"."invoice_changelog_status_enum" USING "status"::"text"::"public"."invoice_changelog_status_enum"`);
        await queryRunner.query(`DROP TYPE "public"."invoice_changelog_status_enum_old"`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TYPE "public"."invoice_changelog_status_enum_old" AS ENUM('closed', 'draft', 'inReview', 'paid', 'readyToPay', 'void')`);
        await queryRunner.query(`ALTER TABLE "invoice_changelog" ALTER COLUMN "status" TYPE "public"."invoice_changelog_status_enum_old" USING "status"::"text"::"public"."invoice_changelog_status_enum_old"`);
        await queryRunner.query(`DROP TYPE "public"."invoice_changelog_status_enum"`);
        await queryRunner.query(`ALTER TYPE "public"."invoice_changelog_status_enum_old" RENAME TO "invoice_changelog_status_enum"`);
        await queryRunner.query(`CREATE TYPE "public"."invoices_status_enum_old" AS ENUM('closed', 'draft', 'inReview', 'paid', 'readyToPay', 'void')`);
        await queryRunner.query(`ALTER TABLE "invoices" ALTER COLUMN "status" TYPE "public"."invoices_status_enum_old" USING "status"::"text"::"public"."invoices_status_enum_old"`);
        await queryRunner.query(`DROP TYPE "public"."invoices_status_enum"`);
        await queryRunner.query(`ALTER TYPE "public"."invoices_status_enum_old" RENAME TO "invoices_status_enum"`);
    }

}
