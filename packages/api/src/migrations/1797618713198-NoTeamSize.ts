import { MigrationInterface, QueryRunner } from "typeorm";

export class NoTeamSize1797618713198 implements MigrationInterface {
    name = 'NoTeamSize1797618713198'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "organization_profile" ALTER COLUMN "teamSize" DROP NOT NULL`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "organization_profile" ALTER COLUMN "teamSize" SET NOT NULL`);
    }

}
