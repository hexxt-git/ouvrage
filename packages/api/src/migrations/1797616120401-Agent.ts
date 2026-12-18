import { MigrationInterface, QueryRunner } from "typeorm";

export class Agent1797616120401 implements MigrationInterface {
    name = 'Agent1797616120401'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "agent_run" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "organizationId" text NOT NULL, "purpose" text NOT NULL, "model" text NOT NULL, "inputTokens" integer NOT NULL, "outputTokens" integer NOT NULL, "costUsd" double precision NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "agent_run_pkey" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "agent_run_organizationId_idx" ON "agent_run"  ("organizationId") `);
        await queryRunner.query(`CREATE INDEX "agent_run_createdAt_idx" ON "agent_run"  ("createdAt") `);
        await queryRunner.query(`CREATE TABLE "source" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "organizationId" text NOT NULL, "library" boolean NOT NULL DEFAULT false, "projectId" text, "title" text NOT NULL, "key" text, "fileName" text, "mime" text, "size" integer, "status" text NOT NULL DEFAULT 'ready', "markdown" text NOT NULL DEFAULT '', "summary" text NOT NULL DEFAULT '', "createdById" text, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "source_pkey" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "source_projectId_idx" ON "source"  ("projectId") `);
        await queryRunner.query(`CREATE INDEX "source_createdById_idx" ON "source"  ("createdById") `);
        await queryRunner.query(`CREATE INDEX "source_organizationId_library_idx" ON "source"  ("organizationId", "library") `);
        await queryRunner.query(`CREATE TABLE "document_issue" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "documentId" uuid NOT NULL, "category" text NOT NULL, "quote" text, "section" text NOT NULL, "summary" text NOT NULL, "explanation" text NOT NULL, "suggestion" text, "against" jsonb, "dismissed" boolean NOT NULL DEFAULT false, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "document_issue_pkey" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "document_issue_documentId_idx" ON "document_issue"  ("documentId") `);
        await queryRunner.query(`ALTER TABLE "organization_profile" ADD "demo" boolean NOT NULL DEFAULT false`);
        await queryRunner.query(`ALTER TABLE "document" ADD "suggestions" jsonb NOT NULL DEFAULT '[]'`);
        await queryRunner.query(`ALTER TABLE "document" ADD "reviewDueAt" TIMESTAMP WITH TIME ZONE`);
        await queryRunner.query(`ALTER TABLE "document" ADD "reviewedRevision" integer`);
        await queryRunner.query(`CREATE INDEX "document_reviewDueAt_idx" ON "document"  ("reviewDueAt") `);
        await queryRunner.query(`ALTER TABLE "agent_run" ADD CONSTRAINT "agent_run_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "source" ADD CONSTRAINT "source_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "source" ADD CONSTRAINT "source_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "document_issue" ADD CONSTRAINT "document_issue_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "document"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "document_issue" DROP CONSTRAINT "document_issue_documentId_fkey"`);
        await queryRunner.query(`ALTER TABLE "source" DROP CONSTRAINT "source_createdById_fkey"`);
        await queryRunner.query(`ALTER TABLE "source" DROP CONSTRAINT "source_organizationId_fkey"`);
        await queryRunner.query(`ALTER TABLE "agent_run" DROP CONSTRAINT "agent_run_organizationId_fkey"`);
        await queryRunner.query(`DROP INDEX "public"."document_reviewDueAt_idx"`);
        await queryRunner.query(`ALTER TABLE "document" DROP COLUMN "reviewedRevision"`);
        await queryRunner.query(`ALTER TABLE "document" DROP COLUMN "reviewDueAt"`);
        await queryRunner.query(`ALTER TABLE "document" DROP COLUMN "suggestions"`);
        await queryRunner.query(`ALTER TABLE "organization_profile" DROP COLUMN "demo"`);
        await queryRunner.query(`DROP INDEX "public"."document_issue_documentId_idx"`);
        await queryRunner.query(`DROP TABLE "document_issue"`);
        await queryRunner.query(`DROP INDEX "public"."source_organizationId_library_idx"`);
        await queryRunner.query(`DROP INDEX "public"."source_createdById_idx"`);
        await queryRunner.query(`DROP INDEX "public"."source_projectId_idx"`);
        await queryRunner.query(`DROP TABLE "source"`);
        await queryRunner.query(`DROP INDEX "public"."agent_run_createdAt_idx"`);
        await queryRunner.query(`DROP INDEX "public"."agent_run_organizationId_idx"`);
        await queryRunner.query(`DROP TABLE "agent_run"`);
    }

}
