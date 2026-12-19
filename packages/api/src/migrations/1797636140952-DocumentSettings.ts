import { MigrationInterface, QueryRunner } from "typeorm";

export class DocumentSettings1797636140952 implements MigrationInterface {
    name = 'DocumentSettings1797636140952'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "document" ADD "details" jsonb NOT NULL DEFAULT '{}'`);
        await queryRunner.query(`ALTER TABLE "document" ADD "reviewedText" text`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "document" DROP COLUMN "reviewedText"`);
        await queryRunner.query(`ALTER TABLE "document" DROP COLUMN "details"`);
    }

}
