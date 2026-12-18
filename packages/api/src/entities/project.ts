import { Column, Entity, Index, JoinColumn, ManyToOne, PrimaryColumn, PrimaryGeneratedColumn } from "typeorm";
import { User } from "./auth.js";
import { Organization } from "./organization.js";

/** Groups the documents of the same work. */
@Entity({ name: "project" })
@Index("project_organizationId_createdAt_id_idx", ["organizationId", "createdAt", "id"])
export class Project {
    @PrimaryGeneratedColumn("uuid", { primaryKeyConstraintName: "project_pkey" })
    id: string;

    @Column({ type: "text" })
    organizationId: string;

    @ManyToOne(() => Organization, { onDelete: "CASCADE" })
    @JoinColumn({ name: "organizationId", foreignKeyConstraintName: "project_organizationId_fkey" })
    organization?: Organization;

    @Column({ type: "text" })
    name: string;

    /** The client or department it is for; empty when there is none. */
    @Column({ type: "text", default: "" })
    client: string;

    /** What it is about, in the team's words. */
    @Column({ type: "text", default: "" })
    brief: string;

    /** Neither read nor written: documents are added to a project, not declared with it. */
    @Column({ type: "text", array: true, default: () => "'{}'" })
    kinds: string[];

    @Index("project_createdById_idx")
    @Column({ type: "text", nullable: true })
    createdById: string | null;

    @ManyToOne(() => User, { onDelete: "SET NULL" })
    @JoinColumn({ name: "createdById", foreignKeyConstraintName: "project_createdById_fkey" })
    createdBy?: User;

    @Column({ type: "timestamptz", default: () => "now()" })
    createdAt: Date;

    /** Set while it is put away. */
    @Column({ type: "timestamptz", nullable: true })
    archivedAt: Date | null;
}

/** Who works on a project, its creator included. */
@Entity({ name: "project_member" })
export class ProjectMember {
    @PrimaryColumn({ type: "uuid", primaryKeyConstraintName: "project_member_pkey" })
    projectId: string;

    @ManyToOne(() => Project, { onDelete: "CASCADE" })
    @JoinColumn({ name: "projectId", foreignKeyConstraintName: "project_member_projectId_fkey" })
    project?: Project;

    @Index("project_member_userId_idx")
    @PrimaryColumn({ type: "text", primaryKeyConstraintName: "project_member_pkey" })
    userId: string;

    @ManyToOne(() => User, { onDelete: "CASCADE" })
    @JoinColumn({ name: "userId", foreignKeyConstraintName: "project_member_userId_fkey" })
    user?: User;
}

export const projectEntities = [Project, ProjectMember];
