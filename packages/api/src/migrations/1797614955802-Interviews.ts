import { MigrationInterface, QueryRunner } from "typeorm";

export class Interviews1797614955802 implements MigrationInterface {
    name = 'Interviews1797614955802'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "interview" ("organizationId" text NOT NULL, "userId" text NOT NULL, "projectId" text NOT NULL, "state" jsonb NOT NULL, "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "interview_pkey" PRIMARY KEY ("organizationId", "userId", "projectId"))`);
        await queryRunner.query(`CREATE INDEX "interview_userId_idx" ON "interview"  ("userId") `);
        await queryRunner.query(`ALTER TABLE "interview" ADD CONSTRAINT "interview_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "interview" ADD CONSTRAINT "interview_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "interview" DROP CONSTRAINT "interview_userId_fkey"`);
        await queryRunner.query(`ALTER TABLE "interview" DROP CONSTRAINT "interview_organizationId_fkey"`);
        await queryRunner.query(`DROP INDEX "public"."interview_userId_idx"`);
        await queryRunner.query(`DROP TABLE "interview"`);
    }

}
