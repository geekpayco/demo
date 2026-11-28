import { MigrationInterface, QueryRunner } from "typeorm";

export class migration1680097627477 implements MigrationInterface {
    name = 'migration1680097627477'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TYPE "public"."team_roles_role_enum" RENAME TO "team_roles_role_enum_old"`);
        await queryRunner.query(`CREATE TYPE "public"."team_roles_role_enum" AS ENUM('contractor', 'owner', 'admin', 'approver', 'member')`);
        await queryRunner.query(`ALTER TABLE "team_roles" ALTER COLUMN "role" TYPE "public"."team_roles_role_enum" USING "role"::"text"::"public"."team_roles_role_enum"`);
        await queryRunner.query(`DROP TYPE "public"."team_roles_role_enum_old"`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TYPE "public"."team_roles_role_enum_old" AS ENUM('contractor', 'member', 'owner')`);
        await queryRunner.query(`ALTER TABLE "team_roles" ALTER COLUMN "role" TYPE "public"."team_roles_role_enum_old" USING "role"::"text"::"public"."team_roles_role_enum_old"`);
        await queryRunner.query(`DROP TYPE "public"."team_roles_role_enum"`);
        await queryRunner.query(`ALTER TYPE "public"."team_roles_role_enum_old" RENAME TO "team_roles_role_enum"`);
    }

}
