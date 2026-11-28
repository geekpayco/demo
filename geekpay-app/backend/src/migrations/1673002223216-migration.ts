import { MigrationInterface, QueryRunner } from 'typeorm';

export class migration1673002223216 implements MigrationInterface {
  name = 'migration1673002223216'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "invoices" DROP CONSTRAINT "FK_3f04f7017aefe7b237a68723686"`);
    await queryRunner.query(`ALTER TABLE "invoices" DROP CONSTRAINT "FK_9b8b34a590b279db9b565072e06"`);
    await queryRunner.query(`CREATE TYPE "public"."wallets_protocol_enum" AS ENUM('near', 'eth')`);
    await queryRunner.query(`CREATE TYPE "public"."wallets_type_enum" AS ENUM('Unknown Wallet', 'Near Wallet', 'Sender Wallet', 'Ledger Wallet')`);
    await queryRunner.query(`CREATE TABLE "wallets"
                             (
                                 "id"         uuid                             NOT NULL DEFAULT uuid_generate_v4(),
                                 "created_at" TIMESTAMP                        NOT NULL DEFAULT now(),
                                 "updated_at" TIMESTAMP                        NOT NULL DEFAULT now(),
                                 "name"       character varying                NOT NULL,
                                 "account"    character varying                NOT NULL,
                                 "protocol"   "public"."wallets_protocol_enum" NOT NULL,
                                 "type"       "public"."wallets_type_enum"     NOT NULL DEFAULT 'Near Wallet',
                                 "userId"     uuid,
                                 CONSTRAINT "PK_8402e5df5a30a229380e83e4f7e" PRIMARY KEY ("id")
                             )`);
    await queryRunner.query(`CREATE TABLE "teams"
                             (
                                 "id"             uuid              NOT NULL DEFAULT uuid_generate_v4(),
                                 "created_at"     TIMESTAMP         NOT NULL DEFAULT now(),
                                 "updated_at"     TIMESTAMP         NOT NULL DEFAULT now(),
                                 "name"           character varying NOT NULL,
                                 "address"        character varying NOT NULL,
                                 "representative" character varying NOT NULL,
                                 "ownerId"        uuid              NOT NULL,
                                 CONSTRAINT "PK_7e5523774a38b08a6236d322403" PRIMARY KEY ("id")
                             )`);
    await queryRunner.query(`CREATE TYPE "public"."team_roles_role_enum" AS ENUM('contractor', 'owner', 'member')`);
    await queryRunner.query(`CREATE TABLE "team_roles"
                             (
                                 "id"         uuid                            NOT NULL DEFAULT uuid_generate_v4(),
                                 "created_at" TIMESTAMP                       NOT NULL DEFAULT now(),
                                 "updated_at" TIMESTAMP                       NOT NULL DEFAULT now(),
                                 "role"       "public"."team_roles_role_enum" NOT NULL,
                                 "userId"     uuid,
                                 "teamId"     uuid,
                                 CONSTRAINT "PK_4d682873a391d93b0e5fe2f082f" PRIMARY KEY ("id")
                             )`);
    await queryRunner.query(`CREATE TYPE "public"."users_role_enum" AS ENUM('company', 'contractor')`);
    await queryRunner.query(`CREATE TABLE "users"
                             (
                                 "id"                      uuid                       NOT NULL DEFAULT uuid_generate_v4(),
                                 "created_at"              TIMESTAMP                  NOT NULL DEFAULT now(),
                                 "updated_at"              TIMESTAMP                  NOT NULL DEFAULT now(),
                                 "name"                    character varying,
                                 "surname"                 character varying,
                                 "account_id"              character varying,
                                 "email"                   character varying          NOT NULL,
                                 "password"                character varying          NOT NULL,
                                 "role"                    "public"."users_role_enum" NOT NULL,
                                 "verified"                boolean                    NOT NULL DEFAULT false,
                                 "is_welcome_discarded"    boolean                    NOT NULL DEFAULT false,
                                 "otp_enabled"             boolean                    NOT NULL DEFAULT false,
                                 "otp_verified"            boolean                    NOT NULL DEFAULT false,
                                 "verificationCode"        text,
                                 "verificationCodeExpires" TIMESTAMP                  NOT NULL DEFAULT now(),
                                 "otp_ascii"               character varying,
                                 "otp_hex"                 character varying,
                                 "otp_base32"              character varying,
                                 "otp_auth_url"            character varying,
                                 "teamId"                  uuid,
                                 CONSTRAINT "UQ_97672ac88f789774dd47f7c8be3" UNIQUE ("email"),
                                 CONSTRAINT "PK_a3ffb1c0c8416b9fc6f907b7433" PRIMARY KEY ("id")
                             )`);
    await queryRunner.query(`CREATE INDEX "user_email_index" ON "users" ("email") `);
    await queryRunner.query(`CREATE INDEX "user_verificationCode_index" ON "users" ("verificationCode") `);
    await queryRunner.query(`CREATE TABLE "user_relations"
                             (
                                 "inviterId" uuid NOT NULL,
                                 "inviteeId" uuid NOT NULL,
                                 CONSTRAINT "PK_60acb20ec5743d77d4fbeb80ffd" PRIMARY KEY ("inviterId", "inviteeId")
                             )`);
    await queryRunner.query(`CREATE INDEX "IDX_34c60fe0be249fae95ba6b6f47" ON "user_relations" ("inviterId") `);
    await queryRunner.query(`CREATE INDEX "IDX_e069df4c3f0c39e7a81a442053" ON "user_relations" ("inviteeId") `);
    await queryRunner.query(`CREATE TABLE "user_teams"
                             (
                                 "userId" uuid NOT NULL,
                                 "teamId" uuid NOT NULL,
                                 CONSTRAINT "PK_583ce6ba7e9002dc8237b306229" PRIMARY KEY ("userId", "teamId")
                             )`);
    await queryRunner.query(`CREATE INDEX "IDX_7897cc33fd8068fc74974f3b61" ON "user_teams" ("userId") `);
    await queryRunner.query(`CREATE INDEX "IDX_a15cb9a872f93e1c2dbf90b9b7" ON "user_teams" ("teamId") `);
    await queryRunner.query(`CREATE TABLE "invoice_wallets"
                             (
                                 "invoiceId" uuid NOT NULL,
                                 "walletId"  uuid NOT NULL,
                                 CONSTRAINT "PK_4489b7e50a609f33be28f846ab0" PRIMARY KEY ("invoiceId", "walletId")
                             )`);
    await queryRunner.query(`CREATE INDEX "IDX_72d57978720264518e76c6faf4" ON "invoice_wallets" ("invoiceId") `);
    await queryRunner.query(`CREATE INDEX "IDX_2260bc31f006c81029ed4d9765" ON "invoice_wallets" ("walletId") `);
    await queryRunner.query(`ALTER TABLE "transactions"
        ADD "userId" uuid`);
    await queryRunner.query(`ALTER TABLE "invoices"
        ADD "teamId" uuid`);
    await queryRunner.query(`ALTER TABLE "wallets"
        ADD CONSTRAINT "FK_2ecdb33f23e9a6fc392025c0b97" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    await queryRunner.query(`ALTER TABLE "teams"
        ADD CONSTRAINT "FK_b5ebe13256317503931ecabb556" FOREIGN KEY ("ownerId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    await queryRunner.query(`ALTER TABLE "team_roles"
        ADD CONSTRAINT "FK_fc62d9bc159861f511d1194f794" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    await queryRunner.query(`ALTER TABLE "team_roles"
        ADD CONSTRAINT "FK_6fcd658c29d67d82492e351294b" FOREIGN KEY ("teamId") REFERENCES "teams" ("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    await queryRunner.query(`ALTER TABLE "transactions"
        ADD CONSTRAINT "FK_6bb58f2b6e30cb51a6504599f41" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    await queryRunner.query(`ALTER TABLE "users"
        ADD CONSTRAINT "FK_d1803064187c8f38e57a9c4984c" FOREIGN KEY ("teamId") REFERENCES "teams" ("id") ON DELETE SET NULL ON UPDATE NO ACTION`);
    await queryRunner.query(`ALTER TABLE "invoices"
        ADD CONSTRAINT "FK_3f04f7017aefe7b237a68723686" FOREIGN KEY ("receiverId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    await queryRunner.query(`ALTER TABLE "invoices"
        ADD CONSTRAINT "FK_9b8b34a590b279db9b565072e06" FOREIGN KEY ("senderId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    await queryRunner.query(`ALTER TABLE "invoices"
        ADD CONSTRAINT "FK_09aebcfbd035d1ec313f2c600cd" FOREIGN KEY ("teamId") REFERENCES "teams" ("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    await queryRunner.query(`ALTER TABLE "user_relations"
        ADD CONSTRAINT "FK_34c60fe0be249fae95ba6b6f476" FOREIGN KEY ("inviterId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE`);
    await queryRunner.query(`ALTER TABLE "user_relations"
        ADD CONSTRAINT "FK_e069df4c3f0c39e7a81a442053a" FOREIGN KEY ("inviteeId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE`);
    await queryRunner.query(`ALTER TABLE "user_teams"
        ADD CONSTRAINT "FK_7897cc33fd8068fc74974f3b613" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE`);
    await queryRunner.query(`ALTER TABLE "user_teams"
        ADD CONSTRAINT "FK_a15cb9a872f93e1c2dbf90b9b7f" FOREIGN KEY ("teamId") REFERENCES "teams" ("id") ON DELETE CASCADE ON UPDATE CASCADE`);
    await queryRunner.query(`ALTER TABLE "invoice_wallets"
        ADD CONSTRAINT "FK_72d57978720264518e76c6faf4b" FOREIGN KEY ("invoiceId") REFERENCES "invoices" ("id") ON DELETE CASCADE ON UPDATE CASCADE`);
    await queryRunner.query(`ALTER TABLE "invoice_wallets"
        ADD CONSTRAINT "FK_2260bc31f006c81029ed4d97652" FOREIGN KEY ("walletId") REFERENCES "wallets" ("id") ON DELETE CASCADE ON UPDATE CASCADE`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "invoice_wallets" DROP CONSTRAINT "FK_2260bc31f006c81029ed4d97652"`);
    await queryRunner.query(`ALTER TABLE "invoice_wallets" DROP CONSTRAINT "FK_72d57978720264518e76c6faf4b"`);
    await queryRunner.query(`ALTER TABLE "user_teams" DROP CONSTRAINT "FK_a15cb9a872f93e1c2dbf90b9b7f"`);
    await queryRunner.query(`ALTER TABLE "user_teams" DROP CONSTRAINT "FK_7897cc33fd8068fc74974f3b613"`);
    await queryRunner.query(`ALTER TABLE "user_relations" DROP CONSTRAINT "FK_e069df4c3f0c39e7a81a442053a"`);
    await queryRunner.query(`ALTER TABLE "user_relations" DROP CONSTRAINT "FK_34c60fe0be249fae95ba6b6f476"`);
    await queryRunner.query(`ALTER TABLE "invoices" DROP CONSTRAINT "FK_09aebcfbd035d1ec313f2c600cd"`);
    await queryRunner.query(`ALTER TABLE "invoices" DROP CONSTRAINT "FK_9b8b34a590b279db9b565072e06"`);
    await queryRunner.query(`ALTER TABLE "invoices" DROP CONSTRAINT "FK_3f04f7017aefe7b237a68723686"`);
    await queryRunner.query(`ALTER TABLE "users" DROP CONSTRAINT "FK_d1803064187c8f38e57a9c4984c"`);
    await queryRunner.query(`ALTER TABLE "transactions" DROP CONSTRAINT "FK_6bb58f2b6e30cb51a6504599f41"`);
    await queryRunner.query(`ALTER TABLE "team_roles" DROP CONSTRAINT "FK_6fcd658c29d67d82492e351294b"`);
    await queryRunner.query(`ALTER TABLE "team_roles" DROP CONSTRAINT "FK_fc62d9bc159861f511d1194f794"`);
    await queryRunner.query(`ALTER TABLE "teams" DROP CONSTRAINT "FK_b5ebe13256317503931ecabb556"`);
    await queryRunner.query(`ALTER TABLE "wallets" DROP CONSTRAINT "FK_2ecdb33f23e9a6fc392025c0b97"`);
    await queryRunner.query(`ALTER TABLE "invoices" DROP COLUMN "teamId"`);
    await queryRunner.query(`ALTER TABLE "transactions" DROP COLUMN "userId"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_2260bc31f006c81029ed4d9765"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_72d57978720264518e76c6faf4"`);
    await queryRunner.query(`DROP TABLE "invoice_wallets"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_a15cb9a872f93e1c2dbf90b9b7"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_7897cc33fd8068fc74974f3b61"`);
    await queryRunner.query(`DROP TABLE "user_teams"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_e069df4c3f0c39e7a81a442053"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_34c60fe0be249fae95ba6b6f47"`);
    await queryRunner.query(`DROP TABLE "user_relations"`);
    await queryRunner.query(`DROP INDEX "public"."user_verificationCode_index"`);
    await queryRunner.query(`DROP INDEX "public"."user_email_index"`);
    await queryRunner.query(`DROP TABLE "users"`);
    await queryRunner.query(`DROP TYPE "public"."users_role_enum"`);
    await queryRunner.query(`DROP TABLE "team_roles"`);
    await queryRunner.query(`DROP TYPE "public"."team_roles_role_enum"`);
    await queryRunner.query(`DROP TABLE "teams"`);
    await queryRunner.query(`DROP TABLE "wallets"`);
    await queryRunner.query(`DROP TYPE "public"."wallets_type_enum"`);
    await queryRunner.query(`DROP TYPE "public"."wallets_protocol_enum"`);
    await queryRunner.query(`ALTER TABLE "invoices"
        ADD CONSTRAINT "FK_9b8b34a590b279db9b565072e06" FOREIGN KEY ("senderId") REFERENCES "companies" ("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    await queryRunner.query(`ALTER TABLE "invoices"
        ADD CONSTRAINT "FK_3f04f7017aefe7b237a68723686" FOREIGN KEY ("receiverId") REFERENCES "contractors" ("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
  }

}
