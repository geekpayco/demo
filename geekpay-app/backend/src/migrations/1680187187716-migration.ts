import { MigrationInterface, QueryRunner } from "typeorm";

export class migration1680187187716 implements MigrationInterface {
    name = 'migration1680187187716'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "team_roles" ALTER COLUMN "role" TYPE "public"."team_roles_role_enum" array USING array["role"::"text"::"public"."team_roles_role_enum"]`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "team_roles" ALTER COLUMN "role" TYPE "public"."team_roles_role_enum" USING "role"[1]`);
    }

}
