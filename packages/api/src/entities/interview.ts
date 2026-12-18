import { Column, Entity, Index, JoinColumn, ManyToOne, PrimaryColumn } from "typeorm";
import { User } from "./auth.js";
import { Organization } from "./organization.js";

/** The questions one person is answering for one new document of a project; gone once it is written. */
@Entity({ name: "interview" })
export class Interview {
    @PrimaryColumn({ type: "text", primaryKeyConstraintName: "interview_pkey" })
    organizationId: string;

    @ManyToOne(() => Organization, { onDelete: "CASCADE" })
    @JoinColumn({ name: "organizationId", foreignKeyConstraintName: "interview_organizationId_fkey" })
    organization?: Organization;

    @Index("interview_userId_idx")
    @PrimaryColumn({ type: "text", primaryKeyConstraintName: "interview_pkey" })
    userId: string;

    @ManyToOne(() => User, { onDelete: "CASCADE" })
    @JoinColumn({ name: "userId", foreignKeyConstraintName: "interview_userId_fkey" })
    user?: User;

    /**
     * Not a foreign key: a demo's scripted interview has `demo/` before its project, which may be a sample, and all
     * but the person's first one there have `/` and an id of their own after it.
     */
    @PrimaryColumn({ type: "text", primaryKeyConstraintName: "interview_pkey" })
    projectId: string;

    /** The answers given and those being typed, as whoever asks the questions keeps them. */
    @Column({ type: "jsonb" })
    state: object;

    @Column({ type: "timestamptz", default: () => "now()" })
    updatedAt: Date;
}

export const interviewEntities = [Interview];
