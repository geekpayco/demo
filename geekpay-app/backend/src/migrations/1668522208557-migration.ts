import { type MigrationInterface, type QueryRunner } from 'typeorm';

export class migration1668522208557 implements MigrationInterface {
  name = 'migration1668522208557';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('CREATE TYPE "public"."contractors_role_enum" AS ENUM(\'company\', \'contractor\')');
    await queryRunner.query('CREATE TABLE "contractors" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), "name" character varying NOT NULL DEFAULT \'\', "surname" character varying NOT NULL DEFAULT \'\', "account_id" character varying NOT NULL, "email" character varying NOT NULL, "password" character varying NOT NULL, "balances" json NOT NULL DEFAULT \'{}\', "role" "public"."contractors_role_enum" NOT NULL DEFAULT \'contractor\', "verified" boolean NOT NULL DEFAULT false, "verificationCode" text, "info" json NOT NULL DEFAULT \'{}\', "verificationCodeExpires" TIMESTAMP NOT NULL DEFAULT now(), "companyId" uuid, CONSTRAINT "UQ_947e0bb38506bbe52c399cdefab" UNIQUE ("account_id"), CONSTRAINT "UQ_328795c0f98ae88f6fcbc9f36d8" UNIQUE ("email"), CONSTRAINT "PK_6dbfde8813cdc4c4689f1e1e503" PRIMARY KEY ("id"))');
    await queryRunner.query('CREATE INDEX "IDX_947e0bb38506bbe52c399cdefa" ON "contractors" ("account_id") ');
    await queryRunner.query('CREATE INDEX "contractor_email_index" ON "contractors" ("email") ');
    await queryRunner.query('CREATE INDEX "verificationCode_index" ON "contractors" ("verificationCode") ');
    await queryRunner.query('CREATE TABLE "invoices" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), "status" character varying NOT NULL, "tokens" json NOT NULL DEFAULT \'{}\', "comment" character varying NOT NULL, "invoice_id" integer NOT NULL, "total_amount" integer NOT NULL DEFAULT \'0\', "created_on_blockchain" boolean NOT NULL DEFAULT false, "is_approved_to_withdraw" boolean NOT NULL DEFAULT false, "author" character varying NOT NULL DEFAULT \'\', "txs" text array NOT NULL DEFAULT \'{}\', "recieverId" uuid, "senderId" uuid, CONSTRAINT "PK_668cef7c22a427fd822cc1be3ce" PRIMARY KEY ("id"))');
    await queryRunner.query('CREATE TYPE "public"."companies_role_enum" AS ENUM(\'company\', \'contractor\')');
    await queryRunner.query('CREATE TABLE "companies" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), "name" character varying NOT NULL, "surname" character varying NOT NULL, "account_id" character varying NOT NULL, "email" character varying NOT NULL, "password" character varying NOT NULL, "balances" json NOT NULL DEFAULT \'{}\', "role" "public"."companies_role_enum" NOT NULL DEFAULT \'company\', "verified" boolean NOT NULL DEFAULT false, "info" json NOT NULL DEFAULT \'{}\', "verificationCode" text, "verificationCodeExpires" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_59caaf4ca872d0014267d036627" UNIQUE ("account_id"), CONSTRAINT "UQ_d0af6f5866201d5cb424767744a" UNIQUE ("email"), CONSTRAINT "PK_d4bc3e82a314fa9e29f652c2c22" PRIMARY KEY ("id"))');
    await queryRunner.query('CREATE INDEX "company_email_index" ON "companies" ("email") ');
    await queryRunner.query('CREATE INDEX "company_verificationCode_index" ON "companies" ("verificationCode") ');
    await queryRunner.query('ALTER TABLE "contractors" ADD CONSTRAINT "FK_fb55f60c7bc0cbc0d8f28da104c" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE NO ACTION ON UPDATE NO ACTION');
    await queryRunner.query('ALTER TABLE "invoices" ADD CONSTRAINT "FK_cc91c96a22e5433bd121b8e0b00" FOREIGN KEY ("recieverId") REFERENCES "contractors"("id") ON DELETE NO ACTION ON UPDATE NO ACTION');
    await queryRunner.query('ALTER TABLE "invoices" ADD CONSTRAINT "FK_9b8b34a590b279db9b565072e06" FOREIGN KEY ("senderId") REFERENCES "companies"("id") ON DELETE NO ACTION ON UPDATE NO ACTION');
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE "invoices" DROP CONSTRAINT "FK_9b8b34a590b279db9b565072e06"');
    await queryRunner.query('ALTER TABLE "invoices" DROP CONSTRAINT "FK_cc91c96a22e5433bd121b8e0b00"');
    await queryRunner.query('ALTER TABLE "contractors" DROP CONSTRAINT "FK_fb55f60c7bc0cbc0d8f28da104c"');
    await queryRunner.query('DROP INDEX "public"."company_verificationCode_index"');
    await queryRunner.query('DROP INDEX "public"."company_email_index"');
    await queryRunner.query('DROP TABLE "companies"');
    await queryRunner.query('DROP TYPE "public"."companies_role_enum"');
    await queryRunner.query('DROP TABLE "invoices"');
    await queryRunner.query('DROP INDEX "public"."verificationCode_index"');
    await queryRunner.query('DROP INDEX "public"."contractor_email_index"');
    await queryRunner.query('DROP INDEX "public"."IDX_947e0bb38506bbe52c399cdefa"');
    await queryRunner.query('DROP TABLE "contractors"');
    await queryRunner.query('DROP TYPE "public"."contractors_role_enum"');
  }
}
