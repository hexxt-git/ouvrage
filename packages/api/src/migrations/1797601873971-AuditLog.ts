import { MigrationInterface, QueryRunner } from "typeorm";

export class AuditLog1797601873971 implements MigrationInterface {
    name = 'AuditLog1797601873971'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "audit_log" ("id" BIGSERIAL NOT NULL, "organizationId" text NOT NULL, "actorId" text, "actorName" text NOT NULL, "action" text NOT NULL, "subject" text, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "audit_log_pkey" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "audit_log_actorId_idx" ON "audit_log"  ("actorId") `);
        await queryRunner.query(`CREATE INDEX "audit_log_organizationId_id_idx" ON "audit_log"  ("organizationId", "id") `);
        await queryRunner.query(`ALTER TABLE "audit_log" ADD CONSTRAINT "audit_log_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "audit_log" ADD CONSTRAINT "audit_log_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "audit_log" DROP CONSTRAINT "audit_log_actorId_fkey"`);
        await queryRunner.query(`ALTER TABLE "audit_log" DROP CONSTRAINT "audit_log_organizationId_fkey"`);
        await queryRunner.query(`DROP INDEX "public"."audit_log_organizationId_id_idx"`);
        await queryRunner.query(`DROP INDEX "public"."audit_log_actorId_idx"`);
        await queryRunner.query(`DROP TABLE "audit_log"`);
    }

}
