import { MigrationInterface, QueryRunner } from 'typeorm';

export class migration1674493237983 implements MigrationInterface {
  name = 'migration1674493237983'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "transactions"
        ADD "gas" numeric NOT NULL DEFAULT '0'`);
    await queryRunner.query(`ALTER TABLE "transactions"
        ADD "fee" numeric NOT NULL DEFAULT '0'`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "transactions" DROP COLUMN "fee"`);
    await queryRunner.query(`ALTER TABLE "transactions" DROP COLUMN "gas"`);
  }

}
