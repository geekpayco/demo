import { type MigrationInterface, type QueryRunner } from 'typeorm';

export class migration1672318790292 implements MigrationInterface {
  name = 'migration1672318790292';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE "contractors" DROP CONSTRAINT "FK_fb55f60c7bc0cbc0d8f28da104c"');
    await queryRunner.query('ALTER TABLE "transactions" DROP CONSTRAINT "FK_9bde8424ba459604061c4cb01f2"');
    await queryRunner.query('ALTER TABLE "invoices" DROP CONSTRAINT "FK_9b8b34a590b279db9b565072e06"');
    await queryRunner.query('ALTER TABLE "contractors" ADD CONSTRAINT "FK_fb55f60c7bc0cbc0d8f28da104c" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE NO ACTION');
    await queryRunner.query('ALTER TABLE "transactions" ADD CONSTRAINT "FK_9bde8424ba459604061c4cb01f2" FOREIGN KEY ("invoiceId") REFERENCES "invoices"("id") ON DELETE CASCADE ON UPDATE NO ACTION');
    await queryRunner.query('ALTER TABLE "invoices" ADD CONSTRAINT "FK_9b8b34a590b279db9b565072e06" FOREIGN KEY ("senderId") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE NO ACTION');
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE "invoices" DROP CONSTRAINT "FK_9b8b34a590b279db9b565072e06"');
    await queryRunner.query('ALTER TABLE "transactions" DROP CONSTRAINT "FK_9bde8424ba459604061c4cb01f2"');
    await queryRunner.query('ALTER TABLE "contractors" DROP CONSTRAINT "FK_fb55f60c7bc0cbc0d8f28da104c"');
    await queryRunner.query('ALTER TABLE "invoices" ADD CONSTRAINT "FK_9b8b34a590b279db9b565072e06" FOREIGN KEY ("senderId") REFERENCES "companies"("id") ON DELETE NO ACTION ON UPDATE NO ACTION');
    await queryRunner.query('ALTER TABLE "transactions" ADD CONSTRAINT "FK_9bde8424ba459604061c4cb01f2" FOREIGN KEY ("invoiceId") REFERENCES "invoices"("id") ON DELETE NO ACTION ON UPDATE NO ACTION');
    await queryRunner.query('ALTER TABLE "contractors" ADD CONSTRAINT "FK_fb55f60c7bc0cbc0d8f28da104c" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE NO ACTION ON UPDATE NO ACTION');
  }
}
