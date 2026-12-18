import { MigrationInterface, QueryRunner } from "typeorm";

export class ProjectArchive1797624728443 implements MigrationInterface {
    name = 'ProjectArchive1797624728443'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "project" ADD "archivedAt" TIMESTAMP WITH TIME ZONE`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "project" DROP COLUMN "archivedAt"`);
    }

}
