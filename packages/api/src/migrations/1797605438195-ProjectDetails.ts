import { MigrationInterface, QueryRunner } from "typeorm";

export class ProjectDetails1797605438195 implements MigrationInterface {
    name = 'ProjectDetails1797605438195'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "project_member" ("projectId" uuid NOT NULL, "userId" text NOT NULL, CONSTRAINT "project_member_pkey" PRIMARY KEY ("projectId", "userId"))`);
        await queryRunner.query(`CREATE INDEX "project_member_userId_idx" ON "project_member"  ("userId") `);
        await queryRunner.query(`ALTER TABLE "project" ADD "brief" text NOT NULL DEFAULT ''`);
        await queryRunner.query(`ALTER TABLE "project" ADD "kinds" text array NOT NULL DEFAULT '{}'`);
        await queryRunner.query(`ALTER TABLE "project_member" ADD CONSTRAINT "project_member_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "project"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "project_member" ADD CONSTRAINT "project_member_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`INSERT INTO "project_member" ("projectId", "userId") SELECT "id", "createdById" FROM "project" WHERE "createdById" IS NOT NULL`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "project_member" DROP CONSTRAINT "project_member_userId_fkey"`);
        await queryRunner.query(`ALTER TABLE "project_member" DROP CONSTRAINT "project_member_projectId_fkey"`);
        await queryRunner.query(`ALTER TABLE "project" DROP COLUMN "kinds"`);
        await queryRunner.query(`ALTER TABLE "project" DROP COLUMN "brief"`);
        await queryRunner.query(`DROP INDEX "public"."project_member_userId_idx"`);
        await queryRunner.query(`DROP TABLE "project_member"`);
    }

}
