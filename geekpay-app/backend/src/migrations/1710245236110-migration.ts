import { MigrationInterface, QueryRunner } from "typeorm";

export class Migration1710245236110 implements MigrationInterface {
    name = 'Migration1710245236110'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "teams" ALTER COLUMN "subscription" SET DEFAULT 'escrow'`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "teams" ALTER COLUMN "subscription" SET DEFAULT 'team'`);
    }

}
