import { MigrationInterface, QueryRunner } from "typeorm";

export class Research1797618072023 implements MigrationInterface {
    name = 'Research1797618072023'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "company_research" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "userId" text NOT NULL, "website" text NOT NULL, "status" text NOT NULL DEFAULT 'reading', "pages" text array NOT NULL DEFAULT '{}', "company" jsonb, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "company_research_pkey" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE UNIQUE INDEX "company_research_userId_key" ON "company_research"  ("userId") `);
        await queryRunner.query(`ALTER TABLE "agent_run" DROP CONSTRAINT "agent_run_organizationId_fkey"`);
        await queryRunner.query(`ALTER TABLE "agent_run" ALTER COLUMN "organizationId" DROP NOT NULL`);
        await queryRunner.query(`ALTER TABLE "agent_run" ADD CONSTRAINT "agent_run_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "company_research" ADD CONSTRAINT "company_research_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "company_research" DROP CONSTRAINT "company_research_userId_fkey"`);
        await queryRunner.query(`ALTER TABLE "agent_run" DROP CONSTRAINT "agent_run_organizationId_fkey"`);
        await queryRunner.query(`ALTER TABLE "agent_run" ALTER COLUMN "organizationId" SET NOT NULL`);
        await queryRunner.query(`ALTER TABLE "agent_run" ADD CONSTRAINT "agent_run_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`DROP INDEX "public"."company_research_userId_key"`);
        await queryRunner.query(`DROP TABLE "company_research"`);
    }

}
