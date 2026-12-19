import { MigrationInterface, QueryRunner } from "typeorm";

export class DocumentAudits1797676800000 implements MigrationInterface {
    name = 'DocumentAudits1797676800000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "document_issue" ADD "rule" text`);
        await queryRunner.query(`ALTER TABLE "document_audit" ADD "documentId" uuid`);
        await queryRunner.query(`CREATE UNIQUE INDEX "document_audit_documentId_key" ON "document_audit"  ("documentId") `);
        await queryRunner.query(`ALTER TABLE "document_audit" ADD CONSTRAINT "document_audit_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "document"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "document_audit" DROP CONSTRAINT "document_audit_documentId_fkey"`);
        await queryRunner.query(`DROP INDEX "public"."document_audit_documentId_key"`);
        await queryRunner.query(`ALTER TABLE "document_audit" DROP COLUMN "documentId"`);
        await queryRunner.query(`ALTER TABLE "document_issue" DROP COLUMN "rule"`);
    }

}
