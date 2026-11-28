import { MigrationInterface, QueryRunner } from "typeorm";

export class migration1682419991618 implements MigrationInterface {
    name = 'migration1682419991618'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TYPE "public"."teams_protocol_enum" RENAME TO "teams_protocol_enum_old"`);
        await queryRunner.query(`CREATE TYPE "public"."teams_protocol_enum" AS ENUM('near', 'eth', 'tron', 'bsc')`);
        await queryRunner.query(`ALTER TABLE "teams" ALTER COLUMN "protocol" DROP DEFAULT`);
        await queryRunner.query(`ALTER TABLE "teams" ALTER COLUMN "protocol" TYPE "public"."teams_protocol_enum" USING "protocol"::"text"::"public"."teams_protocol_enum"`);
        await queryRunner.query(`ALTER TABLE "teams" ALTER COLUMN "protocol" SET DEFAULT 'near'`);
        await queryRunner.query(`DROP TYPE "public"."teams_protocol_enum_old"`);
        await queryRunner.query(`ALTER TYPE "public"."transactions_protocol_enum" RENAME TO "transactions_protocol_enum_old"`);
        await queryRunner.query(`CREATE TYPE "public"."transactions_protocol_enum" AS ENUM('near', 'eth', 'tron', 'bsc')`);
        await queryRunner.query(`ALTER TABLE "transactions" ALTER COLUMN "protocol" TYPE "public"."transactions_protocol_enum" USING "protocol"::"text"::"public"."transactions_protocol_enum"`);
        await queryRunner.query(`DROP TYPE "public"."transactions_protocol_enum_old"`);
        await queryRunner.query(`ALTER TYPE "public"."transactions_contract_enum" RENAME TO "transactions_contract_enum_old"`);
        await queryRunner.query(`CREATE TYPE "public"."transactions_contract_enum" AS ENUM('v0.geekpay.near', 'geekpayv0.testnet', '0x2a56AD5A053A93DbD692c58B49E24d0808bE33a8', '0x0745eCc62af42fE0E292060A6fb06F489CC4285f', '0xCD5e5071B41b9350b6914c1E73A1Ab8Fe3Cf7914', 'TLTm6qELmzC3muKu7z28VTHz8EneaBFKW7', 'TB1rzggKfCTj16UwHYBaWftTRjGT58qhAg', 'TXHPM4MQugN3zKGGLDQegZRgrPNKVT9yJD', 'TNfjWmUxy84PDT9NCLfMEZeRgoBB3G4ixp', 'TBUj6qa5piJMEEfJRwkDBNJ2JpkSc1CrtC', 'TGtaryie52tRfP8HoWFaRiqfbdnDKEk9wN', 'TGKjS7gKuYRuaSugbr52zhriUXncqELNdP', 'TCgJ6UXbL2UPNJZCYyJJTGaj9H7EUoMXAv', 'TW8aJuPPvmbXHhbZG2e1E1VkKtMe8LYMW8', '0xe5ee72ccc0506400c1f1e4c1fb873ba483b3656a')`);
        await queryRunner.query(`ALTER TABLE "transactions" ALTER COLUMN "contract" TYPE "public"."transactions_contract_enum" USING "contract"::"text"::"public"."transactions_contract_enum"`);
        await queryRunner.query(`DROP TYPE "public"."transactions_contract_enum_old"`);
        await queryRunner.query(`ALTER TYPE "public"."transactions_token_enum" RENAME TO "transactions_token_enum_old"`);
        await queryRunner.query(`CREATE TYPE "public"."transactions_token_enum" AS ENUM('dac17f958d2ee523a2206206994597c13d831ec7.factory.bridge.near', 'usdt.fakes.testnet', 'a0b86991c6218b36c1d19d4a2e9eb0ce3606eb48.factory.bridge.near', 'usdc.fakes.testnet', 'wrap.testnet', 'wrap.near', 'near.near', 'usd-near', '0xc3A31906AFAbd531A9481737025A5e1Ef77497DD', '0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2', '0xE18C8033Ac659863d73BAb92FdD3B75e8B4aef1f', '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48', '0x39d5942A3c506B1B756c9D899aF073de1Ca8D44d', '0xdAC17F958D2ee523a2206206994597C13D831ec7', '0x2Bf15E6806AE623D1B1e6d52aC2A7A1B22341565', '0x4Fabb145d64652a948d72533023f6E7A623C7C53', 'TB2RjRskzvicg3MxDUAisZgNjNAFXBK27J', 'TNUC9Qb1rRpS5CbWLmNMxXBjyFoydXjWFR', 'TE93XtVFySyw4u5pEoTLLD6xeCbD3L9ucQ', 'TXLAQ63Xg1NAzckPwKHvzw7CSEmLMEqcdj', 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t', '0x55d398326f99059fF775485246999027B3197955', '0x337610d27c682E347C9cD60BD4b3b107C9d34dDd')`);
        await queryRunner.query(`ALTER TABLE "transactions" ALTER COLUMN "token" DROP DEFAULT`);
        await queryRunner.query(`ALTER TABLE "transactions" ALTER COLUMN "token" TYPE "public"."transactions_token_enum" USING "token"::"text"::"public"."transactions_token_enum"`);
        await queryRunner.query(`ALTER TABLE "transactions" ALTER COLUMN "token" SET DEFAULT 'dac17f958d2ee523a2206206994597c13d831ec7.factory.bridge.near'`);
        await queryRunner.query(`DROP TYPE "public"."transactions_token_enum_old"`);
        await queryRunner.query(`ALTER TYPE "public"."invoices_token_enum" RENAME TO "invoices_token_enum_old"`);
        await queryRunner.query(`CREATE TYPE "public"."invoices_token_enum" AS ENUM('dac17f958d2ee523a2206206994597c13d831ec7.factory.bridge.near', 'usdt.fakes.testnet', 'a0b86991c6218b36c1d19d4a2e9eb0ce3606eb48.factory.bridge.near', 'usdc.fakes.testnet', 'wrap.testnet', 'wrap.near', 'near.near', 'usd-near', '0xc3A31906AFAbd531A9481737025A5e1Ef77497DD', '0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2', '0xE18C8033Ac659863d73BAb92FdD3B75e8B4aef1f', '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48', '0x39d5942A3c506B1B756c9D899aF073de1Ca8D44d', '0xdAC17F958D2ee523a2206206994597C13D831ec7', '0x2Bf15E6806AE623D1B1e6d52aC2A7A1B22341565', '0x4Fabb145d64652a948d72533023f6E7A623C7C53', 'TB2RjRskzvicg3MxDUAisZgNjNAFXBK27J', 'TNUC9Qb1rRpS5CbWLmNMxXBjyFoydXjWFR', 'TE93XtVFySyw4u5pEoTLLD6xeCbD3L9ucQ', 'TXLAQ63Xg1NAzckPwKHvzw7CSEmLMEqcdj', 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t', '0x55d398326f99059fF775485246999027B3197955', '0x337610d27c682E347C9cD60BD4b3b107C9d34dDd')`);
        await queryRunner.query(`ALTER TABLE "invoices" ALTER COLUMN "token" DROP DEFAULT`);
        await queryRunner.query(`ALTER TABLE "invoices" ALTER COLUMN "token" TYPE "public"."invoices_token_enum" USING "token"::"text"::"public"."invoices_token_enum"`);
        await queryRunner.query(`ALTER TABLE "invoices" ALTER COLUMN "token" SET DEFAULT 'dac17f958d2ee523a2206206994597c13d831ec7.factory.bridge.near'`);
        await queryRunner.query(`DROP TYPE "public"."invoices_token_enum_old"`);
        await queryRunner.query(`ALTER TYPE "public"."invoices_contract_enum" RENAME TO "invoices_contract_enum_old"`);
        await queryRunner.query(`CREATE TYPE "public"."invoices_contract_enum" AS ENUM('v0.geekpay.near', 'geekpayv0.testnet', '0x2a56AD5A053A93DbD692c58B49E24d0808bE33a8', '0x0745eCc62af42fE0E292060A6fb06F489CC4285f', '0xCD5e5071B41b9350b6914c1E73A1Ab8Fe3Cf7914', 'TLTm6qELmzC3muKu7z28VTHz8EneaBFKW7', 'TB1rzggKfCTj16UwHYBaWftTRjGT58qhAg', 'TXHPM4MQugN3zKGGLDQegZRgrPNKVT9yJD', 'TNfjWmUxy84PDT9NCLfMEZeRgoBB3G4ixp', 'TBUj6qa5piJMEEfJRwkDBNJ2JpkSc1CrtC', 'TGtaryie52tRfP8HoWFaRiqfbdnDKEk9wN', 'TGKjS7gKuYRuaSugbr52zhriUXncqELNdP', 'TCgJ6UXbL2UPNJZCYyJJTGaj9H7EUoMXAv', 'TW8aJuPPvmbXHhbZG2e1E1VkKtMe8LYMW8', '0xe5ee72ccc0506400c1f1e4c1fb873ba483b3656a')`);
        await queryRunner.query(`ALTER TABLE "invoices" ALTER COLUMN "contract" TYPE "public"."invoices_contract_enum" USING "contract"::"text"::"public"."invoices_contract_enum"`);
        await queryRunner.query(`DROP TYPE "public"."invoices_contract_enum_old"`);
        await queryRunner.query(`ALTER TYPE "public"."wallets_approvedtokensforwithdraw_enum" RENAME TO "wallets_approvedtokensforwithdraw_enum_old"`);
        await queryRunner.query(`CREATE TYPE "public"."wallets_approvedtokensforwithdraw_enum" AS ENUM('dac17f958d2ee523a2206206994597c13d831ec7.factory.bridge.near', 'usdt.fakes.testnet', 'a0b86991c6218b36c1d19d4a2e9eb0ce3606eb48.factory.bridge.near', 'usdc.fakes.testnet', 'wrap.testnet', 'wrap.near', 'near.near', 'usd-near', '0xc3A31906AFAbd531A9481737025A5e1Ef77497DD', '0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2', '0xE18C8033Ac659863d73BAb92FdD3B75e8B4aef1f', '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48', '0x39d5942A3c506B1B756c9D899aF073de1Ca8D44d', '0xdAC17F958D2ee523a2206206994597C13D831ec7', '0x2Bf15E6806AE623D1B1e6d52aC2A7A1B22341565', '0x4Fabb145d64652a948d72533023f6E7A623C7C53', 'TB2RjRskzvicg3MxDUAisZgNjNAFXBK27J', 'TNUC9Qb1rRpS5CbWLmNMxXBjyFoydXjWFR', 'TE93XtVFySyw4u5pEoTLLD6xeCbD3L9ucQ', 'TXLAQ63Xg1NAzckPwKHvzw7CSEmLMEqcdj', 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t', '0x55d398326f99059fF775485246999027B3197955', '0x337610d27c682E347C9cD60BD4b3b107C9d34dDd')`);
        await queryRunner.query(`ALTER TABLE "wallets" ALTER COLUMN "approvedTokensForWithdraw" DROP DEFAULT`);
        await queryRunner.query(`ALTER TABLE "wallets" ALTER COLUMN "approvedTokensForWithdraw" TYPE "public"."wallets_approvedtokensforwithdraw_enum"[] USING "approvedTokensForWithdraw"::"text"::"public"."wallets_approvedtokensforwithdraw_enum"[]`);
        await queryRunner.query(`ALTER TABLE "wallets" ALTER COLUMN "approvedTokensForWithdraw" SET DEFAULT '{}'`);
        await queryRunner.query(`DROP TYPE "public"."wallets_approvedtokensforwithdraw_enum_old"`);
        await queryRunner.query(`ALTER TYPE "public"."wallets_protocol_enum" RENAME TO "wallets_protocol_enum_old"`);
        await queryRunner.query(`CREATE TYPE "public"."wallets_protocol_enum" AS ENUM('near', 'eth', 'tron', 'bsc')`);
        await queryRunner.query(`ALTER TABLE "wallets" ALTER COLUMN "protocol" TYPE "public"."wallets_protocol_enum" USING "protocol"::"text"::"public"."wallets_protocol_enum"`);
        await queryRunner.query(`DROP TYPE "public"."wallets_protocol_enum_old"`);
        await queryRunner.query(`ALTER TYPE "public"."users_protocol_enum" RENAME TO "users_protocol_enum_old"`);
        await queryRunner.query(`CREATE TYPE "public"."users_protocol_enum" AS ENUM('near', 'eth', 'tron', 'bsc')`);
        await queryRunner.query(`ALTER TABLE "users" ALTER COLUMN "protocol" DROP DEFAULT`);
        await queryRunner.query(`ALTER TABLE "users" ALTER COLUMN "protocol" TYPE "public"."users_protocol_enum" USING "protocol"::"text"::"public"."users_protocol_enum"`);
        await queryRunner.query(`ALTER TABLE "users" ALTER COLUMN "protocol" SET DEFAULT 'near'`);
        await queryRunner.query(`DROP TYPE "public"."users_protocol_enum_old"`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TYPE "public"."users_protocol_enum_old" AS ENUM('eth', 'near', 'tron')`);
        await queryRunner.query(`ALTER TABLE "users" ALTER COLUMN "protocol" DROP DEFAULT`);
        await queryRunner.query(`ALTER TABLE "users" ALTER COLUMN "protocol" TYPE "public"."users_protocol_enum_old" USING "protocol"::"text"::"public"."users_protocol_enum_old"`);
        await queryRunner.query(`ALTER TABLE "users" ALTER COLUMN "protocol" SET DEFAULT 'near'`);
        await queryRunner.query(`DROP TYPE "public"."users_protocol_enum"`);
        await queryRunner.query(`ALTER TYPE "public"."users_protocol_enum_old" RENAME TO "users_protocol_enum"`);
        await queryRunner.query(`CREATE TYPE "public"."wallets_protocol_enum_old" AS ENUM('eth', 'near', 'tron')`);
        await queryRunner.query(`ALTER TABLE "wallets" ALTER COLUMN "protocol" TYPE "public"."wallets_protocol_enum_old" USING "protocol"::"text"::"public"."wallets_protocol_enum_old"`);
        await queryRunner.query(`DROP TYPE "public"."wallets_protocol_enum"`);
        await queryRunner.query(`ALTER TYPE "public"."wallets_protocol_enum_old" RENAME TO "wallets_protocol_enum"`);
        await queryRunner.query(`CREATE TYPE "public"."wallets_approvedtokensforwithdraw_enum_old" AS ENUM('0x2Bf15E6806AE623D1B1e6d52aC2A7A1B22341565', '0x39d5942A3c506B1B756c9D899aF073de1Ca8D44d', '0x4Fabb145d64652a948d72533023f6E7A623C7C53', '0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2', '0xE18C8033Ac659863d73BAb92FdD3B75e8B4aef1f', '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48', '0xc3A31906AFAbd531A9481737025A5e1Ef77497DD', '0xdAC17F958D2ee523a2206206994597C13D831ec7', 'TB2RjRskzvicg3MxDUAisZgNjNAFXBK27J', 'TE93XtVFySyw4u5pEoTLLD6xeCbD3L9ucQ', 'TNUC9Qb1rRpS5CbWLmNMxXBjyFoydXjWFR', 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t', 'TXLAQ63Xg1NAzckPwKHvzw7CSEmLMEqcdj', 'a0b86991c6218b36c1d19d4a2e9eb0ce3606eb48.factory.bridge.near', 'dac17f958d2ee523a2206206994597c13d831ec7.factory.bridge.near', 'near.near', 'usd-near', 'usdc.fakes.testnet', 'usdt.fakes.testnet', 'wrap.near', 'wrap.testnet')`);
        await queryRunner.query(`ALTER TABLE "wallets" ALTER COLUMN "approvedTokensForWithdraw" DROP DEFAULT`);
        await queryRunner.query(`ALTER TABLE "wallets" ALTER COLUMN "approvedTokensForWithdraw" TYPE "public"."wallets_approvedtokensforwithdraw_enum_old"[] USING "approvedTokensForWithdraw"::"text"::"public"."wallets_approvedtokensforwithdraw_enum_old"[]`);
        await queryRunner.query(`ALTER TABLE "wallets" ALTER COLUMN "approvedTokensForWithdraw" SET DEFAULT '{}'`);
        await queryRunner.query(`DROP TYPE "public"."wallets_approvedtokensforwithdraw_enum"`);
        await queryRunner.query(`ALTER TYPE "public"."wallets_approvedtokensforwithdraw_enum_old" RENAME TO "wallets_approvedtokensforwithdraw_enum"`);
        await queryRunner.query(`CREATE TYPE "public"."invoices_contract_enum_old" AS ENUM('0x0745eCc62af42fE0E292060A6fb06F489CC4285f', '0x2a56AD5A053A93DbD692c58B49E24d0808bE33a8', '0xCD5e5071B41b9350b6914c1E73A1Ab8Fe3Cf7914', 'TB1rzggKfCTj16UwHYBaWftTRjGT58qhAg', 'TBUj6qa5piJMEEfJRwkDBNJ2JpkSc1CrtC', 'TCgJ6UXbL2UPNJZCYyJJTGaj9H7EUoMXAv', 'TGKjS7gKuYRuaSugbr52zhriUXncqELNdP', 'TGtaryie52tRfP8HoWFaRiqfbdnDKEk9wN', 'TLTm6qELmzC3muKu7z28VTHz8EneaBFKW7', 'TNfjWmUxy84PDT9NCLfMEZeRgoBB3G4ixp', 'TW8aJuPPvmbXHhbZG2e1E1VkKtMe8LYMW8', 'TXHPM4MQugN3zKGGLDQegZRgrPNKVT9yJD', 'geekpayv0.testnet', 'v0.geekpay.near')`);
        await queryRunner.query(`ALTER TABLE "invoices" ALTER COLUMN "contract" TYPE "public"."invoices_contract_enum_old" USING "contract"::"text"::"public"."invoices_contract_enum_old"`);
        await queryRunner.query(`DROP TYPE "public"."invoices_contract_enum"`);
        await queryRunner.query(`ALTER TYPE "public"."invoices_contract_enum_old" RENAME TO "invoices_contract_enum"`);
        await queryRunner.query(`CREATE TYPE "public"."invoices_token_enum_old" AS ENUM('0x2Bf15E6806AE623D1B1e6d52aC2A7A1B22341565', '0x39d5942A3c506B1B756c9D899aF073de1Ca8D44d', '0x4Fabb145d64652a948d72533023f6E7A623C7C53', '0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2', '0xE18C8033Ac659863d73BAb92FdD3B75e8B4aef1f', '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48', '0xc3A31906AFAbd531A9481737025A5e1Ef77497DD', '0xdAC17F958D2ee523a2206206994597C13D831ec7', 'TB2RjRskzvicg3MxDUAisZgNjNAFXBK27J', 'TE93XtVFySyw4u5pEoTLLD6xeCbD3L9ucQ', 'TNUC9Qb1rRpS5CbWLmNMxXBjyFoydXjWFR', 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t', 'TXLAQ63Xg1NAzckPwKHvzw7CSEmLMEqcdj', 'a0b86991c6218b36c1d19d4a2e9eb0ce3606eb48.factory.bridge.near', 'dac17f958d2ee523a2206206994597c13d831ec7.factory.bridge.near', 'near.near', 'usd-near', 'usdc.fakes.testnet', 'usdt.fakes.testnet', 'wrap.near', 'wrap.testnet')`);
        await queryRunner.query(`ALTER TABLE "invoices" ALTER COLUMN "token" DROP DEFAULT`);
        await queryRunner.query(`ALTER TABLE "invoices" ALTER COLUMN "token" TYPE "public"."invoices_token_enum_old" USING "token"::"text"::"public"."invoices_token_enum_old"`);
        await queryRunner.query(`ALTER TABLE "invoices" ALTER COLUMN "token" SET DEFAULT 'dac17f958d2ee523a2206206994597c13d831ec7.factory.bridge.near'`);
        await queryRunner.query(`DROP TYPE "public"."invoices_token_enum"`);
        await queryRunner.query(`ALTER TYPE "public"."invoices_token_enum_old" RENAME TO "invoices_token_enum"`);
        await queryRunner.query(`CREATE TYPE "public"."transactions_token_enum_old" AS ENUM('0x2Bf15E6806AE623D1B1e6d52aC2A7A1B22341565', '0x39d5942A3c506B1B756c9D899aF073de1Ca8D44d', '0x4Fabb145d64652a948d72533023f6E7A623C7C53', '0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2', '0xE18C8033Ac659863d73BAb92FdD3B75e8B4aef1f', '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48', '0xc3A31906AFAbd531A9481737025A5e1Ef77497DD', '0xdAC17F958D2ee523a2206206994597C13D831ec7', 'TB2RjRskzvicg3MxDUAisZgNjNAFXBK27J', 'TE93XtVFySyw4u5pEoTLLD6xeCbD3L9ucQ', 'TNUC9Qb1rRpS5CbWLmNMxXBjyFoydXjWFR', 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t', 'TXLAQ63Xg1NAzckPwKHvzw7CSEmLMEqcdj', 'a0b86991c6218b36c1d19d4a2e9eb0ce3606eb48.factory.bridge.near', 'dac17f958d2ee523a2206206994597c13d831ec7.factory.bridge.near', 'near.near', 'usd-near', 'usdc.fakes.testnet', 'usdt.fakes.testnet', 'wrap.near', 'wrap.testnet')`);
        await queryRunner.query(`ALTER TABLE "transactions" ALTER COLUMN "token" DROP DEFAULT`);
        await queryRunner.query(`ALTER TABLE "transactions" ALTER COLUMN "token" TYPE "public"."transactions_token_enum_old" USING "token"::"text"::"public"."transactions_token_enum_old"`);
        await queryRunner.query(`ALTER TABLE "transactions" ALTER COLUMN "token" SET DEFAULT 'dac17f958d2ee523a2206206994597c13d831ec7.factory.bridge.near'`);
        await queryRunner.query(`DROP TYPE "public"."transactions_token_enum"`);
        await queryRunner.query(`ALTER TYPE "public"."transactions_token_enum_old" RENAME TO "transactions_token_enum"`);
        await queryRunner.query(`CREATE TYPE "public"."transactions_contract_enum_old" AS ENUM('0x0745eCc62af42fE0E292060A6fb06F489CC4285f', '0x2a56AD5A053A93DbD692c58B49E24d0808bE33a8', '0xCD5e5071B41b9350b6914c1E73A1Ab8Fe3Cf7914', 'TB1rzggKfCTj16UwHYBaWftTRjGT58qhAg', 'TBUj6qa5piJMEEfJRwkDBNJ2JpkSc1CrtC', 'TCgJ6UXbL2UPNJZCYyJJTGaj9H7EUoMXAv', 'TGKjS7gKuYRuaSugbr52zhriUXncqELNdP', 'TGtaryie52tRfP8HoWFaRiqfbdnDKEk9wN', 'TLTm6qELmzC3muKu7z28VTHz8EneaBFKW7', 'TNfjWmUxy84PDT9NCLfMEZeRgoBB3G4ixp', 'TW8aJuPPvmbXHhbZG2e1E1VkKtMe8LYMW8', 'TXHPM4MQugN3zKGGLDQegZRgrPNKVT9yJD', 'geekpayv0.testnet', 'v0.geekpay.near')`);
        await queryRunner.query(`ALTER TABLE "transactions" ALTER COLUMN "contract" TYPE "public"."transactions_contract_enum_old" USING "contract"::"text"::"public"."transactions_contract_enum_old"`);
        await queryRunner.query(`DROP TYPE "public"."transactions_contract_enum"`);
        await queryRunner.query(`ALTER TYPE "public"."transactions_contract_enum_old" RENAME TO "transactions_contract_enum"`);
        await queryRunner.query(`CREATE TYPE "public"."transactions_protocol_enum_old" AS ENUM('eth', 'near', 'tron')`);
        await queryRunner.query(`ALTER TABLE "transactions" ALTER COLUMN "protocol" TYPE "public"."transactions_protocol_enum_old" USING "protocol"::"text"::"public"."transactions_protocol_enum_old"`);
        await queryRunner.query(`DROP TYPE "public"."transactions_protocol_enum"`);
        await queryRunner.query(`ALTER TYPE "public"."transactions_protocol_enum_old" RENAME TO "transactions_protocol_enum"`);
        await queryRunner.query(`CREATE TYPE "public"."teams_protocol_enum_old" AS ENUM('eth', 'near', 'tron')`);
        await queryRunner.query(`ALTER TABLE "teams" ALTER COLUMN "protocol" DROP DEFAULT`);
        await queryRunner.query(`ALTER TABLE "teams" ALTER COLUMN "protocol" TYPE "public"."teams_protocol_enum_old" USING "protocol"::"text"::"public"."teams_protocol_enum_old"`);
        await queryRunner.query(`ALTER TABLE "teams" ALTER COLUMN "protocol" SET DEFAULT 'near'`);
        await queryRunner.query(`DROP TYPE "public"."teams_protocol_enum"`);
        await queryRunner.query(`ALTER TYPE "public"."teams_protocol_enum_old" RENAME TO "teams_protocol_enum"`);
    }

}
