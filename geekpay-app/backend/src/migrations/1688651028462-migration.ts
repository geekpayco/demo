import { MigrationInterface, QueryRunner } from "typeorm";

export class Migration1688651028462 implements MigrationInterface {
    name = 'Migration1688651028462'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TYPE "public"."contracts_protocol_enum" AS ENUM('near', 'eth', 'tron', 'bsc', 'polygon')`);
        await queryRunner.query(`CREATE TYPE "public"."contracts_address_enum" AS ENUM('v0.geekpay.near', 'geekpayv0.testnet', '0x2a56AD5A053A93DbD692c58B49E24d0808bE33a8', '0x0745eCc62af42fE0E292060A6fb06F489CC4285f', '0xCD5e5071B41b9350b6914c1E73A1Ab8Fe3Cf7914', 'TLTm6qELmzC3muKu7z28VTHz8EneaBFKW7', 'TB1rzggKfCTj16UwHYBaWftTRjGT58qhAg', 'TXHPM4MQugN3zKGGLDQegZRgrPNKVT9yJD', 'TNfjWmUxy84PDT9NCLfMEZeRgoBB3G4ixp', 'TBUj6qa5piJMEEfJRwkDBNJ2JpkSc1CrtC', 'TGtaryie52tRfP8HoWFaRiqfbdnDKEk9wN', 'TGKjS7gKuYRuaSugbr52zhriUXncqELNdP', 'TCgJ6UXbL2UPNJZCYyJJTGaj9H7EUoMXAv', 'TW8aJuPPvmbXHhbZG2e1E1VkKtMe8LYMW8', '0xe5ee72ccc0506400c1f1e4c1fb873ba483b3656a', '0xc6F4BE6a3F989A5353bC73FDc8F14431A49d0fd7', '0x9E5853e915Fb4E9987D228AaA129ed512345E447')`);
        await queryRunner.query(`CREATE TYPE "public"."contracts_type_enum" AS ENUM('standard', 'escrow')`);
        await queryRunner.query(`CREATE TYPE "public"."contracts_fee_percent_enum" AS ENUM('0.1', '1')`);
        await queryRunner.query(`CREATE TABLE "contracts" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), "protocol" "public"."contracts_protocol_enum" NOT NULL, "address" "public"."contracts_address_enum" NOT NULL, "type" "public"."contracts_type_enum" NOT NULL DEFAULT 'standard', "fee_percent" "public"."contracts_fee_percent_enum" NOT NULL DEFAULT '0.1', CONSTRAINT "PK_2c7b8f3a7b1acdd49497d83d0fb" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TYPE "public"."teams_contract_type_enum" AS ENUM('standard', 'escrow')`);
        await queryRunner.query(`ALTER TABLE "teams" ADD "contract_type" "public"."teams_contract_type_enum" NOT NULL DEFAULT 'standard'`);
        await queryRunner.query(`CREATE TYPE "public"."teams_contract_fee_percent_enum" AS ENUM('0.1', '1')`);
        await queryRunner.query(`ALTER TABLE "teams" ADD "contract_fee_percent" "public"."teams_contract_fee_percent_enum" NOT NULL DEFAULT '0.1'`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "teams" DROP COLUMN "contract_fee_percent"`);
        await queryRunner.query(`DROP TYPE "public"."teams_contract_fee_percent_enum"`);
        await queryRunner.query(`ALTER TABLE "teams" DROP COLUMN "contract_type"`);
        await queryRunner.query(`DROP TYPE "public"."teams_contract_type_enum"`);
        await queryRunner.query(`DROP TABLE "contracts"`);
        await queryRunner.query(`DROP TYPE "public"."contracts_fee_percent_enum"`);
        await queryRunner.query(`DROP TYPE "public"."contracts_type_enum"`);
        await queryRunner.query(`DROP TYPE "public"."contracts_address_enum"`);
        await queryRunner.query(`DROP TYPE "public"."contracts_protocol_enum"`);
    }

}
