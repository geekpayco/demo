import { type MigrationInterface, type QueryRunner } from 'typeorm';

export class migration1671548617511 implements MigrationInterface {
  name = 'migration1671548617511';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('CREATE TYPE "public"."transactions_protocol_enum" AS ENUM(\'near\', \'eth\')');
    await queryRunner.query('CREATE TYPE "public"."transactions_operation_enum" AS ENUM(\'payment\', \'withdrawal\', \'refund\')');
    await queryRunner.query('CREATE TYPE "public"."transactions_contract_enum" AS ENUM(\'v0.geekpay.near\', \'geekpayv0.testnet\')');
    await queryRunner.query('CREATE TABLE "transactions" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), "hash" character varying NOT NULL, "account" character varying NOT NULL, "protocol" "public"."transactions_protocol_enum" NOT NULL, "operation" "public"."transactions_operation_enum" NOT NULL, "contract" "public"."transactions_contract_enum" NOT NULL, "invoiceId" uuid, CONSTRAINT "PK_a219afd8dd77ed80f5a862f1db9" PRIMARY KEY ("id"))');
    await queryRunner.query('ALTER TABLE "invoices" DROP COLUMN "txs"');
    await queryRunner.query('ALTER TABLE "transactions" ADD CONSTRAINT "FK_9bde8424ba459604061c4cb01f2" FOREIGN KEY ("invoiceId") REFERENCES "invoices"("id") ON DELETE NO ACTION ON UPDATE NO ACTION');
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE "transactions" DROP CONSTRAINT "FK_9bde8424ba459604061c4cb01f2"');
    await queryRunner.query('ALTER TABLE "invoices" ADD "txs" text array NOT NULL DEFAULT \'{}\'');
    await queryRunner.query('DROP TABLE "transactions"');
    await queryRunner.query('DROP TYPE "public"."transactions_contract_enum"');
    await queryRunner.query('DROP TYPE "public"."transactions_operation_enum"');
    await queryRunner.query('DROP TYPE "public"."transactions_protocol_enum"');
  }
}
