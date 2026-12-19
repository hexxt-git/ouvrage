import { MigrationInterface, QueryRunner } from "typeorm";

export class Audits1797651946222 implements MigrationInterface {
    name = 'Audits1797651946222'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "document_audit" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "organizationId" text NOT NULL, "createdById" text, "name" text NOT NULL, "key" text NOT NULL, "mime" text NOT NULL, "size" integer NOT NULL, "status" text NOT NULL DEFAULT 'reading', "title" text, "markdown" text NOT NULL DEFAULT '', "incomplete" text, "proposals" jsonb NOT NULL DEFAULT '{}', "fields" jsonb NOT NULL DEFAULT '{}', "facts" jsonb, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "document_audit_pkey" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "document_audit_createdById_idx" ON "document_audit"  ("createdById") `);
        await queryRunner.query(`CREATE INDEX "document_audit_organizationId_createdAt_idx" ON "document_audit"  ("organizationId", "createdAt") `);
        await queryRunner.query(`ALTER TABLE "document_audit" ADD CONSTRAINT "document_audit_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "document_audit" ADD CONSTRAINT "document_audit_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "document_audit" DROP CONSTRAINT "document_audit_createdById_fkey"`);
        await queryRunner.query(`ALTER TABLE "document_audit" DROP CONSTRAINT "document_audit_organizationId_fkey"`);
        await queryRunner.query(`DROP INDEX "public"."document_audit_organizationId_createdAt_idx"`);
        await queryRunner.query(`DROP INDEX "public"."document_audit_createdById_idx"`);
        await queryRunner.query(`DROP TABLE "document_audit"`);
    }

}
