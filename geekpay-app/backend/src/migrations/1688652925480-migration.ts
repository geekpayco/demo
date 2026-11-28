import { MigrationInterface, QueryRunner } from 'typeorm';
import config from 'config';

import { ContractEnumType, ProtocolEnumType } from '../entities/model.entity';

export class Migration1688652925480 implements MigrationInterface {

  public async up(queryRunner: QueryRunner): Promise<void> {
    const isProduction = config.get('origin') === 'https://app.geekpay.co';

    let contracts = [
      [ContractEnumType.NEAR_TEST, ProtocolEnumType.NEAR],
      [ContractEnumType.BSC, ProtocolEnumType.POLYGON],
      [ContractEnumType.TRON_TEST_5, ProtocolEnumType.TRON],
      [ContractEnumType.BSC, ProtocolEnumType.BSC],
      [ContractEnumType.ETH_TEST, ProtocolEnumType.ETH],
    ];

    if (isProduction) {
      contracts = [
        [ContractEnumType.NEAR, ProtocolEnumType.NEAR],
        [ContractEnumType.POLYGON, ProtocolEnumType.POLYGON],
        [ContractEnumType.TRON_4, ProtocolEnumType.TRON],
        [ContractEnumType.BSC_2, ProtocolEnumType.BSC],
        [ContractEnumType.ETH, ProtocolEnumType.ETH],
      ];
    }

    for (const [address, protocol] of contracts) {
      await queryRunner.query(
        'insert into contracts (address, protocol) values ($1, $2)',
        [address, protocol]
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.clearTable('contracts')
  }

}
