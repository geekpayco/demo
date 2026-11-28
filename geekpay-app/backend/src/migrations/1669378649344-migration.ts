import { type MigrationInterface, type QueryRunner } from 'typeorm';

export class migration1669378649344 implements MigrationInterface {
  name = 'migration1669378649344';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE "invoices" DROP CONSTRAINT "FK_cc91c96a22e5433bd121b8e0b00"');
    await queryRunner.query('ALTER TABLE "invoices" RENAME COLUMN "recieverId" TO "receiverId"');
    await queryRunner.query('ALTER TABLE "invoices" ADD CONSTRAINT "FK_3f04f7017aefe7b237a68723686" FOREIGN KEY ("receiverId") REFERENCES "contractors"("id") ON DELETE NO ACTION ON UPDATE NO ACTION');
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE "invoices" DROP CONSTRAINT "FK_3f04f7017aefe7b237a68723686"');
    await queryRunner.query('ALTER TABLE "invoices" RENAME COLUMN "receiverId" TO "recieverId"');
    await queryRunner.query('ALTER TABLE "invoices" ADD CONSTRAINT "FK_cc91c96a22e5433bd121b8e0b00" FOREIGN KEY ("recieverId") REFERENCES "contractors"("id") ON DELETE NO ACTION ON UPDATE NO ACTION');
  }
}
