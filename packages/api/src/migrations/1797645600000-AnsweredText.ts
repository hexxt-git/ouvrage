import { MigrationInterface, QueryRunner } from "typeorm";

export class AnsweredText1797645600000 implements MigrationInterface {
    name = 'AnsweredText1797645600000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "document" ADD "answeredText" text`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "document" DROP COLUMN "answeredText"`);
    }

}
