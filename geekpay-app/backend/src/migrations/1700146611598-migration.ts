import { MigrationInterface, QueryRunner } from "typeorm";

export class Migration1700146611598 implements MigrationInterface {
    name = 'Migration1700146611598'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "wallets" DROP COLUMN "approvedTokensForWithdraw"`);
        await queryRunner.query(`DROP TYPE "public"."wallets_approvedtokensforwithdraw_enum"`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TYPE "public"."wallets_approvedtokensforwithdraw_enum" AS ENUM('0x056fd409e1d7a124bd7017459dfea2f387b6d5cd', '0x2791Bca1f2de4661ED88A30C99A7a9449Aa84174', '0x2Bf15E6806AE623D1B1e6d52aC2A7A1B22341565', '0x337610d27c682E347C9cD60BD4b3b107C9d34dDd', '0x3813e82e6f7098b9583FC0F33a962D02018B6803', '0x39d5942A3c506B1B756c9D899aF073de1Ca8D44d', '0x4Fabb145d64652a948d72533023f6E7A623C7C53', '0x55d398326f99059fF775485246999027B3197955', '0x64544969ed7EBf5f083679233325356EbE738930', '0x66e282ae3bf2c46690989F70dB6615ff5Ed2A367', '0x74960A82548E5DB184265A35D3Bc822b353D10D9', '0x8ac76a51cc950d9822d68b83fe1ad97b32cd580d', '0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2', '0xE097d6B3100777DC31B34dC2c58fB524C2e76921', '0xE18C8033Ac659863d73BAb92FdD3B75e8B4aef1f', '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48', '0xc2132D05D31c914a87C6611C10748AEb04B58e8F', '0xc3A31906AFAbd531A9481737025A5e1Ef77497DD', '0xdAC17F958D2ee523a2206206994597C13D831ec7', '0xdAb529f40E671A1D4bF91361c21bf9f0C9712ab7', '0xe9e7cea3dedca5984780bafc599bd69add087d56', '0xeD24FC36d5Ee211Ea25A80239Fb8C4Cfd80f12Ee', 'TB2RjRskzvicg3MxDUAisZgNjNAFXBK27J', 'TE93XtVFySyw4u5pEoTLLD6xeCbD3L9ucQ', 'TNUC9Qb1rRpS5CbWLmNMxXBjyFoydXjWFR', 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t', 'TXLAQ63Xg1NAzckPwKHvzw7CSEmLMEqcdj', 'a0b86991c6218b36c1d19d4a2e9eb0ce3606eb48.factory.bridge.near', 'dac17f958d2ee523a2206206994597c13d831ec7.factory.bridge.near', 'near.near', 'usd-near', 'usdc.fakes.testnet', 'usdt.fakes.testnet', 'usdt.tether-token.near', 'usdtt.fakes.testnet', 'wrap.near', 'wrap.testnet')`);
        await queryRunner.query(`ALTER TABLE "wallets" ADD "approvedTokensForWithdraw" "public"."wallets_approvedtokensforwithdraw_enum" array NOT NULL DEFAULT '{}'`);
    }

}
