import { MigrationInterface, QueryRunner } from "typeorm";

export class migration1683108239800 implements MigrationInterface {
    name = 'migration1683108239800'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TYPE "public"."transactions_contract_enum" RENAME TO "transactions_contract_enum_old"`);
        await queryRunner.query(`CREATE TYPE "public"."transactions_contract_enum" AS ENUM('v0.geekpay.near', 'geekpayv0.testnet', '0x2a56AD5A053A93DbD692c58B49E24d0808bE33a8', '0x0745eCc62af42fE0E292060A6fb06F489CC4285f', '0xCD5e5071B41b9350b6914c1E73A1Ab8Fe3Cf7914', 'TLTm6qELmzC3muKu7z28VTHz8EneaBFKW7', 'TB1rzggKfCTj16UwHYBaWftTRjGT58qhAg', 'TXHPM4MQugN3zKGGLDQegZRgrPNKVT9yJD', 'TNfjWmUxy84PDT9NCLfMEZeRgoBB3G4ixp', 'TBUj6qa5piJMEEfJRwkDBNJ2JpkSc1CrtC', 'TGtaryie52tRfP8HoWFaRiqfbdnDKEk9wN', 'TGKjS7gKuYRuaSugbr52zhriUXncqELNdP', 'TCgJ6UXbL2UPNJZCYyJJTGaj9H7EUoMXAv', 'TW8aJuPPvmbXHhbZG2e1E1VkKtMe8LYMW8', '0xe5ee72ccc0506400c1f1e4c1fb873ba483b3656a', '0xc6F4BE6a3F989A5353bC73FDc8F14431A49d0fd7', '0x9E5853e915Fb4E9987D228AaA129ed512345E447')`);
        await queryRunner.query(`ALTER TABLE "transactions" ALTER COLUMN "contract" TYPE "public"."transactions_contract_enum" USING "contract"::"text"::"public"."transactions_contract_enum"`);
        await queryRunner.query(`DROP TYPE "public"."transactions_contract_enum_old"`);
        await queryRunner.query(`ALTER TYPE "public"."invoices_contract_enum" RENAME TO "invoices_contract_enum_old"`);
        await queryRunner.query(`CREATE TYPE "public"."invoices_contract_enum" AS ENUM('v0.geekpay.near', 'geekpayv0.testnet', '0x2a56AD5A053A93DbD692c58B49E24d0808bE33a8', '0x0745eCc62af42fE0E292060A6fb06F489CC4285f', '0xCD5e5071B41b9350b6914c1E73A1Ab8Fe3Cf7914', 'TLTm6qELmzC3muKu7z28VTHz8EneaBFKW7', 'TB1rzggKfCTj16UwHYBaWftTRjGT58qhAg', 'TXHPM4MQugN3zKGGLDQegZRgrPNKVT9yJD', 'TNfjWmUxy84PDT9NCLfMEZeRgoBB3G4ixp', 'TBUj6qa5piJMEEfJRwkDBNJ2JpkSc1CrtC', 'TGtaryie52tRfP8HoWFaRiqfbdnDKEk9wN', 'TGKjS7gKuYRuaSugbr52zhriUXncqELNdP', 'TCgJ6UXbL2UPNJZCYyJJTGaj9H7EUoMXAv', 'TW8aJuPPvmbXHhbZG2e1E1VkKtMe8LYMW8', '0xe5ee72ccc0506400c1f1e4c1fb873ba483b3656a', '0xc6F4BE6a3F989A5353bC73FDc8F14431A49d0fd7', '0x9E5853e915Fb4E9987D228AaA129ed512345E447')`);
        await queryRunner.query(`ALTER TABLE "invoices" ALTER COLUMN "contract" TYPE "public"."invoices_contract_enum" USING "contract"::"text"::"public"."invoices_contract_enum"`);
        await queryRunner.query(`DROP TYPE "public"."invoices_contract_enum_old"`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TYPE "public"."invoices_contract_enum_old" AS ENUM('v0.geekpay.near', 'geekpayv0.testnet', '0x2a56AD5A053A93DbD692c58B49E24d0808bE33a8', '0x0745eCc62af42fE0E292060A6fb06F489CC4285f', '0xCD5e5071B41b9350b6914c1E73A1Ab8Fe3Cf7914', 'TLTm6qELmzC3muKu7z28VTHz8EneaBFKW7', 'TB1rzggKfCTj16UwHYBaWftTRjGT58qhAg', 'TXHPM4MQugN3zKGGLDQegZRgrPNKVT9yJD', 'TNfjWmUxy84PDT9NCLfMEZeRgoBB3G4ixp', 'TBUj6qa5piJMEEfJRwkDBNJ2JpkSc1CrtC', 'TGtaryie52tRfP8HoWFaRiqfbdnDKEk9wN', 'TGKjS7gKuYRuaSugbr52zhriUXncqELNdP', 'TCgJ6UXbL2UPNJZCYyJJTGaj9H7EUoMXAv', 'TW8aJuPPvmbXHhbZG2e1E1VkKtMe8LYMW8', '0xe5ee72ccc0506400c1f1e4c1fb873ba483b3656a', '0x9E5853e915Fb4E9987D228AaA129ed512345E447')`);
        await queryRunner.query(`ALTER TABLE "invoices" ALTER COLUMN "contract" TYPE "public"."invoices_contract_enum_old" USING "contract"::"text"::"public"."invoices_contract_enum_old"`);
        await queryRunner.query(`DROP TYPE "public"."invoices_contract_enum"`);
        await queryRunner.query(`ALTER TYPE "public"."invoices_contract_enum_old" RENAME TO "invoices_contract_enum"`);
        await queryRunner.query(`CREATE TYPE "public"."transactions_contract_enum_old" AS ENUM('v0.geekpay.near', 'geekpayv0.testnet', '0x2a56AD5A053A93DbD692c58B49E24d0808bE33a8', '0x0745eCc62af42fE0E292060A6fb06F489CC4285f', '0xCD5e5071B41b9350b6914c1E73A1Ab8Fe3Cf7914', 'TLTm6qELmzC3muKu7z28VTHz8EneaBFKW7', 'TB1rzggKfCTj16UwHYBaWftTRjGT58qhAg', 'TXHPM4MQugN3zKGGLDQegZRgrPNKVT9yJD', 'TNfjWmUxy84PDT9NCLfMEZeRgoBB3G4ixp', 'TBUj6qa5piJMEEfJRwkDBNJ2JpkSc1CrtC', 'TGtaryie52tRfP8HoWFaRiqfbdnDKEk9wN', 'TGKjS7gKuYRuaSugbr52zhriUXncqELNdP', 'TCgJ6UXbL2UPNJZCYyJJTGaj9H7EUoMXAv', 'TW8aJuPPvmbXHhbZG2e1E1VkKtMe8LYMW8', '0xe5ee72ccc0506400c1f1e4c1fb873ba483b3656a', '0x9E5853e915Fb4E9987D228AaA129ed512345E447')`);
        await queryRunner.query(`ALTER TABLE "transactions" ALTER COLUMN "contract" TYPE "public"."transactions_contract_enum_old" USING "contract"::"text"::"public"."transactions_contract_enum_old"`);
        await queryRunner.query(`DROP TYPE "public"."transactions_contract_enum"`);
        await queryRunner.query(`ALTER TYPE "public"."transactions_contract_enum_old" RENAME TO "transactions_contract_enum"`);
    }

}
