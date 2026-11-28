import { MigrationInterface, QueryRunner } from 'typeorm';

export class migration1673513992330 implements MigrationInterface {
  name = 'migration1673513992330'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE TYPE "public"."users_protocol_enum" AS ENUM('near', 'eth')`);
    await queryRunner.query(`ALTER TABLE "users"
        ADD "protocol" "public"."users_protocol_enum" NOT NULL DEFAULT 'near'`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "protocol"`);
    await queryRunner.query(`DROP TYPE "public"."users_protocol_enum"`);
  }

}
