import { MigrationInterface, QueryRunner } from "typeorm"

export class Migration1688661289269 implements MigrationInterface {

    public async up(queryRunner: QueryRunner): Promise<void> {
        queryRunner.query(`UPDATE transactions SET "contractsId"=contracts.id FROM contracts WHERE transactions.protocol::"text"=contracts.protocol::"text"`)
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        queryRunner.query(`UPDATE transactions SET "contractsId"=NULL`)
    }

}
