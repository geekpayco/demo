import { MigrationInterface, QueryRunner } from 'typeorm';

export class migration1675342158075 implements MigrationInterface {
  name = 'migration1675342158075'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "transactions" DROP CONSTRAINT "FK_9bde8424ba459604061c4cb01f2"`);
    await queryRunner.query(`CREATE TABLE "transaction_invoices"
                             (
                                 "transactionId" uuid NOT NULL,
                                 "invoiceId"     uuid NOT NULL,
                                 CONSTRAINT "PK_78b633898a67b5814957433819c" PRIMARY KEY ("transactionId", "invoiceId")
                             )`);
    await queryRunner.query(`CREATE INDEX "IDX_1e816bdf4ddc8401dc499b5929" ON "transaction_invoices" ("transactionId") `);
    await queryRunner.query(`CREATE INDEX "IDX_c7f5b68673f86d84efe42be5b9" ON "transaction_invoices" ("invoiceId") `);
    await queryRunner.query(`ALTER TABLE "transactions" DROP COLUMN "invoiceId"`);
    await queryRunner.query(`ALTER TABLE "transaction_invoices"
        ADD CONSTRAINT "FK_1e816bdf4ddc8401dc499b5929c" FOREIGN KEY ("transactionId") REFERENCES "transactions" ("id") ON DELETE CASCADE ON UPDATE CASCADE`);
    await queryRunner.query(`ALTER TABLE "transaction_invoices"
        ADD CONSTRAINT "FK_c7f5b68673f86d84efe42be5b91" FOREIGN KEY ("invoiceId") REFERENCES "invoices" ("id") ON DELETE CASCADE ON UPDATE CASCADE`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "transaction_invoices" DROP CONSTRAINT "FK_c7f5b68673f86d84efe42be5b91"`);
    await queryRunner.query(`ALTER TABLE "transaction_invoices" DROP CONSTRAINT "FK_1e816bdf4ddc8401dc499b5929c"`);
    await queryRunner.query(`ALTER TABLE "transactions"
        ADD "invoiceId" uuid`);
    await queryRunner.query(`DROP INDEX "public"."IDX_c7f5b68673f86d84efe42be5b9"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_1e816bdf4ddc8401dc499b5929"`);
    await queryRunner.query(`DROP TABLE "transaction_invoices"`);
    await queryRunner.query(`ALTER TABLE "transactions"
        ADD CONSTRAINT "FK_9bde8424ba459604061c4cb01f2" FOREIGN KEY ("invoiceId") REFERENCES "invoices" ("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
  }

}
