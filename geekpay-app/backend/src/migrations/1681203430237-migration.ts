import { MigrationInterface, QueryRunner } from "typeorm";

export class migration1681203430237 implements MigrationInterface {
    name = 'migration1681203430237'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TYPE "public"."invoice_reviews_status_enum" AS ENUM('approved', 'rejected', 'awaiting')`);
        await queryRunner.query(`CREATE TABLE "invoice_reviews" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), "status" "public"."invoice_reviews_status_enum" NOT NULL DEFAULT 'awaiting', "comment" character varying, "reviewerId" uuid, "invoiceId" uuid, CONSTRAINT "PK_4ccd6559dbb06b7ec36690261e7" PRIMARY KEY ("id"))`);
        await queryRunner.query(`ALTER TYPE "public"."invoices_status_enum" RENAME TO "invoices_status_enum_old"`);
        await queryRunner.query(`CREATE TYPE "public"."invoices_status_enum" AS ENUM('draft', 'readyToPay', 'paid', 'inReview', 'closed', 'void')`);
        await queryRunner.query(`ALTER TABLE "invoices" ALTER COLUMN "status" TYPE "public"."invoices_status_enum" USING "status"::"text"::"public"."invoices_status_enum"`);
        await queryRunner.query(`DROP TYPE "public"."invoices_status_enum_old"`);
        await queryRunner.query(`ALTER TABLE "invoice_reviews" ADD CONSTRAINT "FK_7f6eb6e4ada3e7c3fd10883b203" FOREIGN KEY ("reviewerId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "invoice_reviews" ADD CONSTRAINT "FK_7868f28bd1b502fecfb543ed60a" FOREIGN KEY ("invoiceId") REFERENCES "invoices"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "invoice_reviews" DROP CONSTRAINT "FK_7868f28bd1b502fecfb543ed60a"`);
        await queryRunner.query(`ALTER TABLE "invoice_reviews" DROP CONSTRAINT "FK_7f6eb6e4ada3e7c3fd10883b203"`);
        await queryRunner.query(`CREATE TYPE "public"."invoices_status_enum_old" AS ENUM('draft', 'readyToPay', 'paid', 'closed', 'void')`);
        await queryRunner.query(`ALTER TABLE "invoices" ALTER COLUMN "status" TYPE "public"."invoices_status_enum_old" USING "status"::"text"::"public"."invoices_status_enum_old"`);
        await queryRunner.query(`DROP TYPE "public"."invoices_status_enum"`);
        await queryRunner.query(`ALTER TYPE "public"."invoices_status_enum_old" RENAME TO "invoices_status_enum"`);
        await queryRunner.query(`DROP TABLE "invoice_reviews"`);
        await queryRunner.query(`DROP TYPE "public"."invoice_reviews_status_enum"`);
    }

}
