import { MigrationInterface, QueryRunner } from "typeorm";

export class Documents1797614288325 implements MigrationInterface {
    name = 'Documents1797614288325'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "document" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "projectId" uuid NOT NULL, "title" text NOT NULL, "kind" text NOT NULL, "status" text NOT NULL DEFAULT 'draft', "markdown" text NOT NULL, "revision" integer NOT NULL DEFAULT '1', "messages" jsonb NOT NULL DEFAULT '[]', "pendingSince" TIMESTAMP WITH TIME ZONE, "pendingEditorIds" text array NOT NULL DEFAULT '{}', "updatedById" text, "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "document_pkey" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "document_updatedById_idx" ON "document"  ("updatedById") `);
        await queryRunner.query(`CREATE INDEX "document_projectId_updatedAt_idx" ON "document"  ("projectId", "updatedAt") `);
        await queryRunner.query(`CREATE TABLE "document_version" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "documentId" uuid NOT NULL, "markdown" text NOT NULL, "editorIds" text array NOT NULL DEFAULT '{}', "savedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "document_version_pkey" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "document_version_documentId_savedAt_idx" ON "document_version"  ("documentId", "savedAt") `);
        await queryRunner.query(`ALTER TABLE "document" ADD CONSTRAINT "document_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "project"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "document" ADD CONSTRAINT "document_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "document_version" ADD CONSTRAINT "document_version_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "document"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "document_version" DROP CONSTRAINT "document_version_documentId_fkey"`);
        await queryRunner.query(`ALTER TABLE "document" DROP CONSTRAINT "document_updatedById_fkey"`);
        await queryRunner.query(`ALTER TABLE "document" DROP CONSTRAINT "document_projectId_fkey"`);
        await queryRunner.query(`DROP INDEX "public"."document_version_documentId_savedAt_idx"`);
        await queryRunner.query(`DROP TABLE "document_version"`);
        await queryRunner.query(`DROP INDEX "public"."document_projectId_updatedAt_idx"`);
        await queryRunner.query(`DROP INDEX "public"."document_updatedById_idx"`);
        await queryRunner.query(`DROP TABLE "document"`);
    }

}
