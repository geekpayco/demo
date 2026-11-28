import { MigrationInterface, QueryRunner } from "typeorm";

export class migration1674817476679 implements MigrationInterface {
    name = 'migration1674817476679'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TYPE "public"."transactions_operation_enum" RENAME TO "transactions_operation_enum_old"`);
        await queryRunner.query(`CREATE TYPE "public"."transactions_operation_enum" AS ENUM('payment', 'withdrawal', 'void')`);
        await queryRunner.query(`ALTER TABLE "transactions" ALTER COLUMN "operation" TYPE "public"."transactions_operation_enum" USING "operation"::"text"::"public"."transactions_operation_enum"`);
        await queryRunner.query(`DROP TYPE "public"."transactions_operation_enum_old"`);
        await queryRunner.query(`ALTER TYPE "public"."invoices_status_enum" RENAME TO "invoices_status_enum_old"`);
        await queryRunner.query(`CREATE TYPE "public"."invoices_status_enum" AS ENUM('draft', 'readyToPay', 'paid', 'closed', 'void')`);
        await queryRunner.query(`ALTER TABLE "invoices" ALTER COLUMN "status" TYPE "public"."invoices_status_enum" USING "status"::"text"::"public"."invoices_status_enum"`);
        await queryRunner.query(`DROP TYPE "public"."invoices_status_enum_old"`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TYPE "public"."invoices_status_enum_old" AS ENUM('draft', 'readyToPay', 'paid', 'closed', 'refund')`);
        await queryRunner.query(`ALTER TABLE "invoices" ALTER COLUMN "status" TYPE "public"."invoices_status_enum_old" USING "status"::"text"::"public"."invoices_status_enum_old"`);
        await queryRunner.query(`DROP TYPE "public"."invoices_status_enum"`);
        await queryRunner.query(`ALTER TYPE "public"."invoices_status_enum_old" RENAME TO "invoices_status_enum"`);
        await queryRunner.query(`CREATE TYPE "public"."transactions_operation_enum_old" AS ENUM('payment', 'withdrawal', 'refund')`);
        await queryRunner.query(`ALTER TABLE "transactions" ALTER COLUMN "operation" TYPE "public"."transactions_operation_enum_old" USING "operation"::"text"::"public"."transactions_operation_enum_old"`);
        await queryRunner.query(`DROP TYPE "public"."transactions_operation_enum"`);
        await queryRunner.query(`ALTER TYPE "public"."transactions_operation_enum_old" RENAME TO "transactions_operation_enum"`);
    }

}
