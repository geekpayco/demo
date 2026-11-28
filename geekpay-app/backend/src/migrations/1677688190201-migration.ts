import { MigrationInterface, QueryRunner } from "typeorm";

export class migration1677688190201 implements MigrationInterface {
    name = 'migration1677688190201'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TYPE "public"."transactions_contract_enum" RENAME TO "transactions_contract_enum_old"`);
        await queryRunner.query(`CREATE TYPE "public"."transactions_contract_enum" AS ENUM('v0.geekpay.near', 'geekpayv0.testnet', '0x2a56AD5A053A93DbD692c58B49E24d0808bE33a8', '0x0745eCc62af42fE0E292060A6fb06F489CC4285f', '0xCD5e5071B41b9350b6914c1E73A1Ab8Fe3Cf7914', 'TLTm6qELmzC3muKu7z28VTHz8EneaBFKW7', 'TB1rzggKfCTj16UwHYBaWftTRjGT58qhAg', 'TXHPM4MQugN3zKGGLDQegZRgrPNKVT9yJD', 'TGtaryie52tRfP8HoWFaRiqfbdnDKEk9wN', 'TGKjS7gKuYRuaSugbr52zhriUXncqELNdP', 'TCgJ6UXbL2UPNJZCYyJJTGaj9H7EUoMXAv')`);
        await queryRunner.query(`ALTER TABLE "transactions" ALTER COLUMN "contract" TYPE "public"."transactions_contract_enum" USING "contract"::"text"::"public"."transactions_contract_enum"`);
        await queryRunner.query(`DROP TYPE "public"."transactions_contract_enum_old"`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TYPE "public"."transactions_contract_enum_old" AS ENUM('v0.geekpay.near', 'geekpayv0.testnet', '0x2a56AD5A053A93DbD692c58B49E24d0808bE33a8', '0x0745eCc62af42fE0E292060A6fb06F489CC4285f', '0xCD5e5071B41b9350b6914c1E73A1Ab8Fe3Cf7914', 'TLTm6qELmzC3muKu7z28VTHz8EneaBFKW7', 'TB1rzggKfCTj16UwHYBaWftTRjGT58qhAg', 'TXHPM4MQugN3zKGGLDQegZRgrPNKVT9yJD', 'TGtaryie52tRfP8HoWFaRiqfbdnDKEk9wN', 'TGKjS7gKuYRuaSugbr52zhriUXncqELNdP')`);
        await queryRunner.query(`ALTER TABLE "transactions" ALTER COLUMN "contract" TYPE "public"."transactions_contract_enum_old" USING "contract"::"text"::"public"."transactions_contract_enum_old"`);
        await queryRunner.query(`DROP TYPE "public"."transactions_contract_enum"`);
        await queryRunner.query(`ALTER TYPE "public"."transactions_contract_enum_old" RENAME TO "transactions_contract_enum"`);
    }

}
