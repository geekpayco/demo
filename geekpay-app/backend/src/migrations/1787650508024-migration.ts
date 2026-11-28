import { MigrationInterface, QueryRunner } from "typeorm";

export class Migration1787650508024 implements MigrationInterface {
    name = 'Migration1787650508024'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TYPE "public"."near_intents_status_enum" AS ENUM('PENDING_DEPOSIT', 'KNOWN_DEPOSIT_TX', 'PROCESSING', 'SUCCESS', 'INCOMPLETE_DEPOSIT', 'REFUNDED', 'FAILED', 'UNKNOWN')`);
        await queryRunner.query(`CREATE TABLE "near_intents" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), "deposit_address" character varying NOT NULL, "origin_asset" character varying NOT NULL, "destination_asset" character varying NOT NULL, "amount_in" character varying NOT NULL, "amount_in_usd" numeric, "amount_out" character varying NOT NULL, "status" "public"."near_intents_status_enum" NOT NULL DEFAULT 'PENDING_DEPOSIT', "deadline" TIMESTAMP WITH TIME ZONE NOT NULL, "quote" jsonb NOT NULL DEFAULT '{}', "invoiceId" uuid, CONSTRAINT "PK_31f3e03d32ad68ec1f7e1f38201" PRIMARY KEY ("id"))`);
        await queryRunner.query(`ALTER TABLE "near_intents" ADD CONSTRAINT "FK_73a9b2787b58ff76ddc24fd8261" FOREIGN KEY ("invoiceId") REFERENCES "invoices"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "near_intents" DROP CONSTRAINT "FK_73a9b2787b58ff76ddc24fd8261"`);
        await queryRunner.query(`DROP TABLE "near_intents"`);
        await queryRunner.query(`DROP TYPE "public"."near_intents_status_enum"`);
    }

}
