import { MigrationInterface, QueryRunner } from "typeorm";

export class migration1680611073445 implements MigrationInterface {
    name = 'migration1680611073445'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "teams" ADD "approvalsRequired" numeric NOT NULL DEFAULT '0'`);
        await queryRunner.query(`ALTER TABLE "teams" ADD "approvalThreshold" numeric NOT NULL DEFAULT '0'`);
        await queryRunner.query(`ALTER TABLE "team_roles" ADD "isDefaultApprover" boolean NOT NULL DEFAULT false`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "team_roles" DROP COLUMN "isDefaultApprover"`);
        await queryRunner.query(`ALTER TABLE "teams" DROP COLUMN "approvalThreshold"`);
        await queryRunner.query(`ALTER TABLE "teams" DROP COLUMN "approvalsRequired"`);
    }

}
