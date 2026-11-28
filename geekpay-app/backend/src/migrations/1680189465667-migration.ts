import { MigrationInterface, QueryRunner } from "typeorm";

export class migration1680189465667 implements MigrationInterface {
    name = 'migration1680189465667'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "team_roles" RENAME COLUMN "role" TO "roles"`);
        await queryRunner.query(`ALTER TYPE "public"."team_roles_role_enum" RENAME TO "team_roles_roles_enum"`);
        await queryRunner.query(`ALTER TABLE "team_roles" ALTER COLUMN "roles" SET DEFAULT '{}'`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "team_roles" ALTER COLUMN "roles" DROP DEFAULT`);
        await queryRunner.query(`ALTER TYPE "public"."team_roles_roles_enum" RENAME TO "team_roles_role_enum"`);
        await queryRunner.query(`ALTER TABLE "team_roles" RENAME COLUMN "roles" TO "role"`);
    }

}
