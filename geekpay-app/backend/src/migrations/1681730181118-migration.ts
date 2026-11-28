import { MigrationInterface, QueryRunner } from "typeorm";

export class migration1681730181118 implements MigrationInterface {
    name = 'migration1681730181118'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TYPE "public"."invoice_changelog_type_enum" AS ENUM('created', 'updated', 'reviewed', 'commented')`);
        await queryRunner.query(`CREATE TYPE "public"."invoice_changelog_status_enum" AS ENUM('draft', 'readyToPay', 'paid', 'inReview', 'closed', 'void')`);
        await queryRunner.query(`CREATE TYPE "public"."invoice_changelog_reviewstatus_enum" AS ENUM('approved', 'rejected', 'awaiting')`);
        await queryRunner.query(`CREATE TABLE "invoice_changelog" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), "type" "public"."invoice_changelog_type_enum" NOT NULL, "status" "public"."invoice_changelog_status_enum" NOT NULL, "reviewStatus" "public"."invoice_changelog_reviewstatus_enum", "comment" character varying, "userId" uuid, "invoiceId" uuid, CONSTRAINT "PK_b5a01e75759ecec60df2a635a83" PRIMARY KEY ("id"))`);
        await queryRunner.query(`ALTER TABLE "invoice_changelog" ADD CONSTRAINT "FK_add9bb85c129020788b28296aaf" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "invoice_changelog" ADD CONSTRAINT "FK_826c155f31332ed55ec380dfa8f" FOREIGN KEY ("invoiceId") REFERENCES "invoices"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "invoice_changelog" DROP CONSTRAINT "FK_826c155f31332ed55ec380dfa8f"`);
        await queryRunner.query(`ALTER TABLE "invoice_changelog" DROP CONSTRAINT "FK_add9bb85c129020788b28296aaf"`);
        await queryRunner.query(`DROP TABLE "invoice_changelog"`);
        await queryRunner.query(`DROP TYPE "public"."invoice_changelog_reviewstatus_enum"`);
        await queryRunner.query(`DROP TYPE "public"."invoice_changelog_status_enum"`);
        await queryRunner.query(`DROP TYPE "public"."invoice_changelog_type_enum"`);
    }

}
