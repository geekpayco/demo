import config from 'config';
import { MigrationInterface, QueryRunner } from "typeorm"
import { ContractEnumType, ContractFeePercentEnumType, ProtocolEnumType } from '../entities/model.entity';

export class Migration1710406821970 implements MigrationInterface {

    public async up(queryRunner: QueryRunner): Promise<void> {
        const isProduction = config.get('origin') === 'https://app.geekpay.co';

        let contracts = [
            [ContractEnumType.POLYGON_TEST_ZERO_PERCENT, ProtocolEnumType.POLYGON],
            [ContractEnumType.TRON_TEST_ZERO_PERCENT, ProtocolEnumType.TRON],
            [ContractEnumType.BSC_TEST_ZERO_PERCENT, ProtocolEnumType.BSC],
            [ContractEnumType.ETH_TEST_ZERO_PERCENT, ProtocolEnumType.ETH],
        ];

        if (isProduction) {
            contracts = [
                [ContractEnumType.POLYGON_ZERO_PERCENT, ProtocolEnumType.POLYGON],
                [ContractEnumType.TRON_ZERO_PERCENT, ProtocolEnumType.TRON],
                [ContractEnumType.BSC_ZERO_PERCENT, ProtocolEnumType.BSC],
                [ContractEnumType.ETH_ZERO_PERCENT, ProtocolEnumType.ETH],
            ];
        }

        for (const [address, protocol] of contracts) {
            await queryRunner.query(
              `insert into contracts (address, protocol, fee_percent) values ($1, $2, $3)`,
              [address, protocol, ContractFeePercentEnumType.ZERO]
            );
        }

        await queryRunner.query(`UPDATE contracts SET fee_percent = $1 WHERE protocol = $2`, [
            ContractFeePercentEnumType.ZERO,
            ProtocolEnumType.NEAR
        ])
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`UPDATE contracts SET fee_percent = $1 WHERE protocol = $2`, [
            ContractFeePercentEnumType.ONE_TENTH,
            ProtocolEnumType.NEAR
        ])

        await queryRunner.query(`delete from contracts where fee_percent = $1`, [ContractFeePercentEnumType.ZERO]);
    }

}
