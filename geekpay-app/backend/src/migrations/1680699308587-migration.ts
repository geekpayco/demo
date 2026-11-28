import { MigrationInterface, QueryRunner } from "typeorm";

export class migration1680699308587 implements MigrationInterface {
    name = 'migration1680699308587'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TYPE "public"."invoices_contract_enum" AS ENUM('v0.geekpay.near', 'geekpayv0.testnet', '0x2a56AD5A053A93DbD692c58B49E24d0808bE33a8', '0x0745eCc62af42fE0E292060A6fb06F489CC4285f', '0xCD5e5071B41b9350b6914c1E73A1Ab8Fe3Cf7914', 'TLTm6qELmzC3muKu7z28VTHz8EneaBFKW7', 'TB1rzggKfCTj16UwHYBaWftTRjGT58qhAg', 'TXHPM4MQugN3zKGGLDQegZRgrPNKVT9yJD', 'TNfjWmUxy84PDT9NCLfMEZeRgoBB3G4ixp', 'TBUj6qa5piJMEEfJRwkDBNJ2JpkSc1CrtC', 'TGtaryie52tRfP8HoWFaRiqfbdnDKEk9wN', 'TGKjS7gKuYRuaSugbr52zhriUXncqELNdP', 'TCgJ6UXbL2UPNJZCYyJJTGaj9H7EUoMXAv', 'TW8aJuPPvmbXHhbZG2e1E1VkKtMe8LYMW8')`);
        await queryRunner.query(`ALTER TABLE "invoices" ADD "contract" "public"."invoices_contract_enum"`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "invoices" DROP COLUMN "contract"`);
        await queryRunner.query(`DROP TYPE "public"."invoices_contract_enum"`);
    }

}
