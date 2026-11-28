import { MigrationInterface, QueryRunner } from "typeorm";

export class migration1677845167005 implements MigrationInterface {
    name = 'migration1677845167005'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "tags" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), "title" character varying NOT NULL, "userId" uuid, "teamId" uuid, CONSTRAINT "PK_e7dc17249a1148a1970748eda99" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "invoice_tags" ("invoiceId" uuid NOT NULL, "tagId" uuid NOT NULL, CONSTRAINT "PK_62b949d7d07d7d15fa1db4d0b5c" PRIMARY KEY ("invoiceId", "tagId"))`);
        await queryRunner.query(`CREATE INDEX "IDX_34da79a03c64a31651a9d10776" ON "invoice_tags" ("invoiceId") `);
        await queryRunner.query(`CREATE INDEX "IDX_5595500a5218cc50fdfa6f7785" ON "invoice_tags" ("tagId") `);
        await queryRunner.query(`ALTER TABLE "tags" ADD CONSTRAINT "FK_92e67dc508c705dd66c94615576" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "tags" ADD CONSTRAINT "FK_a77182f8628e30cc478b549246b" FOREIGN KEY ("teamId") REFERENCES "teams"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "invoice_tags" ADD CONSTRAINT "FK_34da79a03c64a31651a9d10776c" FOREIGN KEY ("invoiceId") REFERENCES "invoices"("id") ON DELETE CASCADE ON UPDATE CASCADE`);
        await queryRunner.query(`ALTER TABLE "invoice_tags" ADD CONSTRAINT "FK_5595500a5218cc50fdfa6f77859" FOREIGN KEY ("tagId") REFERENCES "tags"("id") ON DELETE CASCADE ON UPDATE CASCADE`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "invoice_tags" DROP CONSTRAINT "FK_5595500a5218cc50fdfa6f77859"`);
        await queryRunner.query(`ALTER TABLE "invoice_tags" DROP CONSTRAINT "FK_34da79a03c64a31651a9d10776c"`);
        await queryRunner.query(`ALTER TABLE "tags" DROP CONSTRAINT "FK_a77182f8628e30cc478b549246b"`);
        await queryRunner.query(`ALTER TABLE "tags" DROP CONSTRAINT "FK_92e67dc508c705dd66c94615576"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_5595500a5218cc50fdfa6f7785"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_34da79a03c64a31651a9d10776"`);
        await queryRunner.query(`DROP TABLE "invoice_tags"`);
        await queryRunner.query(`DROP TABLE "tags"`);
    }

}
