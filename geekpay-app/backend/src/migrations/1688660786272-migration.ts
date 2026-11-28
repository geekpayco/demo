import { MigrationInterface, QueryRunner } from "typeorm";

export class Migration1688660786272 implements MigrationInterface {
    name = 'Migration1688660786272'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "transactions" ADD "contractsId" uuid`);
        await queryRunner.query(`ALTER TABLE "transactions" ADD CONSTRAINT "FK_985b86e2672aa1461d4add7afc0" FOREIGN KEY ("contractsId") REFERENCES "contracts"("id") ON DELETE SET NULL ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "transactions" DROP CONSTRAINT "FK_985b86e2672aa1461d4add7afc0"`);
        await queryRunner.query(`ALTER TABLE "transactions" DROP COLUMN "contractsId"`);
    }

}
