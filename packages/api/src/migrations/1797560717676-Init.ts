import { MigrationInterface, QueryRunner } from "typeorm";

export class Init1797560717676 implements MigrationInterface {
    name = 'Init1797560717676'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "user" ("id" text NOT NULL, "name" text NOT NULL, "email" text NOT NULL, "emailVerified" boolean NOT NULL DEFAULT false, "image" text, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "user_pkey" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE UNIQUE INDEX "user_email_key" ON "user"  ("email") `);
        await queryRunner.query(`CREATE TABLE "session" ("id" text NOT NULL, "token" text NOT NULL, "userId" text NOT NULL, "expiresAt" TIMESTAMP WITH TIME ZONE NOT NULL, "ipAddress" text, "userAgent" text, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "session_pkey" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE UNIQUE INDEX "session_token_key" ON "session"  ("token") `);
        await queryRunner.query(`CREATE INDEX "session_userId_idx" ON "session"  ("userId") `);
        await queryRunner.query(`CREATE TABLE "account" ("id" text NOT NULL, "accountId" text NOT NULL, "providerId" text NOT NULL, "userId" text NOT NULL, "accessToken" text, "refreshToken" text, "idToken" text, "accessTokenExpiresAt" TIMESTAMP WITH TIME ZONE, "refreshTokenExpiresAt" TIMESTAMP WITH TIME ZONE, "scope" text, "password" text, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "account_pkey" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "account_userId_idx" ON "account"  ("userId") `);
        await queryRunner.query(`CREATE TABLE "verification" ("id" text NOT NULL, "identifier" text NOT NULL, "value" text NOT NULL, "expiresAt" TIMESTAMP WITH TIME ZONE NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "verification_pkey" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "verification_identifier_idx" ON "verification"  ("identifier") `);
        await queryRunner.query(`CREATE TABLE "rateLimit" ("id" text NOT NULL, "key" text NOT NULL, "count" integer NOT NULL, "lastRequest" bigint NOT NULL, CONSTRAINT "rateLimit_pkey" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE UNIQUE INDEX "rateLimit_key_key" ON "rateLimit"  ("key") `);
        await queryRunner.query(`CREATE TABLE "document" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "ownerId" text NOT NULL, "title" text NOT NULL, "kind" text NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "document_kind_check" CHECK ("kind" IN ('prd', 'brd', 'srs', 'frd', 'other')), CONSTRAINT "document_pkey" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "document_ownerId_idx" ON "document"  ("ownerId") `);
        await queryRunner.query(`ALTER TABLE "session" ADD CONSTRAINT "session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "account" ADD CONSTRAINT "account_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "document" ADD CONSTRAINT "document_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "document" DROP CONSTRAINT "document_ownerId_fkey"`);
        await queryRunner.query(`ALTER TABLE "account" DROP CONSTRAINT "account_userId_fkey"`);
        await queryRunner.query(`ALTER TABLE "session" DROP CONSTRAINT "session_userId_fkey"`);
        await queryRunner.query(`DROP INDEX "public"."document_ownerId_idx"`);
        await queryRunner.query(`DROP TABLE "document"`);
        await queryRunner.query(`DROP INDEX "public"."rateLimit_key_key"`);
        await queryRunner.query(`DROP TABLE "rateLimit"`);
        await queryRunner.query(`DROP INDEX "public"."verification_identifier_idx"`);
        await queryRunner.query(`DROP TABLE "verification"`);
        await queryRunner.query(`DROP INDEX "public"."account_userId_idx"`);
        await queryRunner.query(`DROP TABLE "account"`);
        await queryRunner.query(`DROP INDEX "public"."session_userId_idx"`);
        await queryRunner.query(`DROP INDEX "public"."session_token_key"`);
        await queryRunner.query(`DROP TABLE "session"`);
        await queryRunner.query(`DROP INDEX "public"."user_email_key"`);
        await queryRunner.query(`DROP TABLE "user"`);
    }

}
