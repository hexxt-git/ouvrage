import { MigrationInterface, QueryRunner } from "typeorm";

export class Organizations1797565881840 implements MigrationInterface {
    name = 'Organizations1797565881840'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "organization" ("id" text NOT NULL, "name" text NOT NULL, "slug" text NOT NULL, "logo" text, "metadata" text, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "organization_pkey" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE UNIQUE INDEX "organization_slug_key" ON "organization"  ("slug") `);
        await queryRunner.query(`CREATE TABLE "member" ("id" text NOT NULL, "organizationId" text NOT NULL, "userId" text NOT NULL, "role" text NOT NULL DEFAULT 'member', "jobTitle" text, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "member_pkey" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "member_organizationId_idx" ON "member"  ("organizationId") `);
        await queryRunner.query(`CREATE INDEX "member_userId_idx" ON "member"  ("userId") `);
        await queryRunner.query(`CREATE UNIQUE INDEX "member_organizationId_userId_key" ON "member"  ("organizationId", "userId") `);
        await queryRunner.query(`CREATE TABLE "invitation" ("id" text NOT NULL, "organizationId" text NOT NULL, "email" text NOT NULL, "role" text, "status" text NOT NULL DEFAULT 'pending', "expiresAt" TIMESTAMP WITH TIME ZONE NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "inviterId" text NOT NULL, CONSTRAINT "invitation_pkey" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "invitation_organizationId_idx" ON "invitation"  ("organizationId") `);
        await queryRunner.query(`CREATE INDEX "invitation_email_idx" ON "invitation"  ("email") `);
        await queryRunner.query(`CREATE TABLE "organization_profile" ("organizationId" text NOT NULL, "industries" text array NOT NULL, "teamSize" text NOT NULL, "goal" text NOT NULL, "source" text, "standards" text NOT NULL, "preset" text, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "organization_profile_pkey" PRIMARY KEY ("organizationId"))`);
        await queryRunner.query(`ALTER TABLE "session" ADD "activeOrganizationId" text`);
        await queryRunner.query(`ALTER TABLE "member" ADD CONSTRAINT "member_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "member" ADD CONSTRAINT "member_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "invitation" ADD CONSTRAINT "invitation_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "invitation" ADD CONSTRAINT "invitation_inviterId_fkey" FOREIGN KEY ("inviterId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "organization_profile" ADD CONSTRAINT "organization_profile_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "organization_profile" DROP CONSTRAINT "organization_profile_organizationId_fkey"`);
        await queryRunner.query(`ALTER TABLE "invitation" DROP CONSTRAINT "invitation_inviterId_fkey"`);
        await queryRunner.query(`ALTER TABLE "invitation" DROP CONSTRAINT "invitation_organizationId_fkey"`);
        await queryRunner.query(`ALTER TABLE "member" DROP CONSTRAINT "member_userId_fkey"`);
        await queryRunner.query(`ALTER TABLE "member" DROP CONSTRAINT "member_organizationId_fkey"`);
        await queryRunner.query(`ALTER TABLE "session" DROP COLUMN "activeOrganizationId"`);
        await queryRunner.query(`DROP TABLE "organization_profile"`);
        await queryRunner.query(`DROP INDEX "public"."invitation_email_idx"`);
        await queryRunner.query(`DROP INDEX "public"."invitation_organizationId_idx"`);
        await queryRunner.query(`DROP TABLE "invitation"`);
        await queryRunner.query(`DROP INDEX "public"."member_organizationId_userId_key"`);
        await queryRunner.query(`DROP INDEX "public"."member_userId_idx"`);
        await queryRunner.query(`DROP INDEX "public"."member_organizationId_idx"`);
        await queryRunner.query(`DROP TABLE "member"`);
        await queryRunner.query(`DROP INDEX "public"."organization_slug_key"`);
        await queryRunner.query(`DROP TABLE "organization"`);
    }

}
