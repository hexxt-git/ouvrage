import { MigrationInterface, QueryRunner } from "typeorm";

export class SourceProjects1797618510612 implements MigrationInterface {
    name = 'SourceProjects1797618510612'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "source" ADD "projectIds" text array NOT NULL DEFAULT '{}'`);
        await queryRunner.query(`UPDATE "source" SET "projectIds" = ARRAY["projectId"] WHERE "projectId" IS NOT NULL`);
        await queryRunner.query(`DROP INDEX "public"."source_projectId_idx"`);
        await queryRunner.query(`DROP INDEX "public"."source_organizationId_library_idx"`);
        await queryRunner.query(`ALTER TABLE "source" DROP COLUMN "library"`);
        await queryRunner.query(`ALTER TABLE "source" DROP COLUMN "projectId"`);
        await queryRunner.query(`CREATE INDEX "source_organizationId_idx" ON "source"  ("organizationId") `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX "public"."source_organizationId_idx"`);
        await queryRunner.query(`ALTER TABLE "source" ADD "projectId" text`);
        await queryRunner.query(`ALTER TABLE "source" ADD "library" boolean NOT NULL DEFAULT false`);
        await queryRunner.query(`UPDATE "source" SET "projectId" = "projectIds"[1], "library" = "projectIds" = '{}'`);
        await queryRunner.query(`ALTER TABLE "source" DROP COLUMN "projectIds"`);
        await queryRunner.query(`CREATE INDEX "source_organizationId_library_idx" ON "source" USING btree ("library", "organizationId") `);
        await queryRunner.query(`CREATE INDEX "source_projectId_idx" ON "source" USING btree ("projectId") `);
    }

}
