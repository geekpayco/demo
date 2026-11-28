import { MigrationInterface, QueryRunner } from "typeorm"
import config from "config";
import { ContractEnumType, ContractFeePercentEnumType, ProtocolEnumType } from "../entities/model.entity";

export class Migration1689090562807 implements MigrationInterface {

    public async up(queryRunner: QueryRunner): Promise<void> {
        const isProduction = config.get('origin') === 'https://app.geekpay.co';

        let contracts = [
            [ContractEnumType.POLYGON_TEST_ONE_PERCENT, ProtocolEnumType.POLYGON],
            [ContractEnumType.TRON_TEST_ONE_PERCENT, ProtocolEnumType.TRON],
            [ContractEnumType.BSC_TEST_ONE_PERCENT, ProtocolEnumType.BSC],
            [ContractEnumType.ETH_TEST_ONE_PERCENT, ProtocolEnumType.ETH],
        ];

        if (isProduction) {
            contracts = [
                [ContractEnumType.POLYGON_ONE_PERCENT, ProtocolEnumType.POLYGON],
                [ContractEnumType.TRON_ONE_PERCENT, ProtocolEnumType.TRON],
                [ContractEnumType.BSC_ONE_PERCENT, ProtocolEnumType.BSC],
                [ContractEnumType.ETH_ONE_PERCENT, ProtocolEnumType.ETH],
            ];
        }

        for (const [address, protocol] of contracts) {
            await queryRunner.query(
              `insert into contracts (address, protocol, fee_percent) values ($1, $2, $3)`,
              [address, protocol, ContractFeePercentEnumType.ONE]
            );
        }
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`delete from contracts where fee_percent = $1`, [ContractFeePercentEnumType.ONE]);
    }

}
