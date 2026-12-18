import { MigrationInterface, QueryRunner } from "typeorm";

export class Projects1797604949418 implements MigrationInterface {
    name = 'Projects1797604949418'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "project" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "organizationId" text NOT NULL, "name" text NOT NULL, "client" text NOT NULL DEFAULT '', "createdById" text, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "project_pkey" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "project_createdById_idx" ON "project"  ("createdById") `);
        await queryRunner.query(`CREATE INDEX "project_organizationId_createdAt_id_idx" ON "project"  ("organizationId", "createdAt", "id") `);
        await queryRunner.query(`ALTER TABLE "project" ADD CONSTRAINT "project_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "project" ADD CONSTRAINT "project_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "project" DROP CONSTRAINT "project_createdById_fkey"`);
        await queryRunner.query(`ALTER TABLE "project" DROP CONSTRAINT "project_organizationId_fkey"`);
        await queryRunner.query(`DROP INDEX "public"."project_organizationId_createdAt_id_idx"`);
        await queryRunner.query(`DROP INDEX "public"."project_createdById_idx"`);
        await queryRunner.query(`DROP TABLE "project"`);
    }

}
