import { MigrationInterface, QueryRunner } from 'typeorm';

export class migration1674537562130 implements MigrationInterface {
  name = 'migration1674537562130'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "transactions"
        ADD "teamId" uuid`);
    await queryRunner.query(`ALTER TABLE "transactions"
        ADD CONSTRAINT "FK_b0d9000e928d1a959af3ff72a78" FOREIGN KEY ("teamId") REFERENCES "teams" ("id") ON DELETE SET NULL ON UPDATE NO ACTION`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "transactions" DROP CONSTRAINT "FK_b0d9000e928d1a959af3ff72a78"`);
    await queryRunner.query(`ALTER TABLE "transactions" DROP COLUMN "teamId"`);
  }

}
