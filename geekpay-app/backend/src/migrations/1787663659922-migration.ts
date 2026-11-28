import { MigrationInterface, QueryRunner } from "typeorm";

export class Migration1787663659922 implements MigrationInterface {
    name = 'Migration1787663659922'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "near_intents" ADD "userId" uuid`);
        await queryRunner.query(`ALTER TABLE "near_intents" ADD CONSTRAINT "FK_ebd9603783f560a71881edf1378" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "near_intents" DROP CONSTRAINT "FK_ebd9603783f560a71881edf1378"`);
        await queryRunner.query(`ALTER TABLE "near_intents" DROP COLUMN "userId"`);
    }

}
