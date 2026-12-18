import { Column, Entity, Index, JoinColumn, ManyToOne, OneToOne, PrimaryColumn } from "typeorm";
import { User } from "./auth.js";

/** Better Auth's organization plugin tables: a workspace, its members and its invitations. */

@Entity({ name: "organization" })
export class Organization {
    @PrimaryColumn({ type: "text", primaryKeyConstraintName: "organization_pkey" })
    id: string;

    @Column({ type: "text" })
    name: string;

    @Index("organization_slug_key", { unique: true })
    @Column({ type: "text" })
    slug: string;

    @Column({ type: "text", nullable: true })
    logo: string | null;

    @Column({ type: "text", nullable: true })
    metadata: string | null;

    @Column({ type: "timestamptz", default: () => "now()" })
    createdAt: Date;
}

@Entity({ name: "member" })
@Index("member_organizationId_userId_key", ["organizationId", "userId"], { unique: true })
export class Member {
    @PrimaryColumn({ type: "text", primaryKeyConstraintName: "member_pkey" })
    id: string;

    @Index("member_organizationId_idx")
    @Column({ type: "text" })
    organizationId: string;

    @ManyToOne(() => Organization, { onDelete: "CASCADE" })
    @JoinColumn({ name: "organizationId", foreignKeyConstraintName: "member_organizationId_fkey" })
    organization?: Organization;

    @Index("member_userId_idx")
    @Column({ type: "text" })
    userId: string;

    @ManyToOne(() => User, { onDelete: "CASCADE" })
    @JoinColumn({ name: "userId", foreignKeyConstraintName: "member_userId_fkey" })
    user?: User;

    /** `admin` or `member` (`MEMBER_ROLES`). */
    @Column({ type: "text", default: "member" })
    role: string;

    /** The person's role in the company, asked at onboarding. */
    @Column({ type: "text", nullable: true })
    jobTitle: string | null;

    @Column({ type: "timestamptz", default: () => "now()" })
    createdAt: Date;
}

@Entity({ name: "invitation" })
export class Invitation {
    @PrimaryColumn({ type: "text", primaryKeyConstraintName: "invitation_pkey" })
    id: string;

    @Index("invitation_organizationId_idx")
    @Column({ type: "text" })
    organizationId: string;

    @ManyToOne(() => Organization, { onDelete: "CASCADE" })
    @JoinColumn({ name: "organizationId", foreignKeyConstraintName: "invitation_organizationId_fkey" })
    organization?: Organization;

    @Index("invitation_email_idx")
    @Column({ type: "text" })
    email: string;

    @Column({ type: "text", nullable: true })
    role: string | null;

    /** pending, accepted, rejected or canceled. */
    @Column({ type: "text", default: "pending" })
    status: string;

    @Column({ type: "timestamptz" })
    expiresAt: Date;

    @Column({ type: "timestamptz", default: () => "now()" })
    createdAt: Date;

    @Column({ type: "text" })
    inviterId: string;

    @ManyToOne(() => User, { onDelete: "CASCADE" })
    @JoinColumn({ name: "inviterId", foreignKeyConstraintName: "invitation_inviterId_fkey" })
    inviter?: User;
}

/** The onboarding answers; ours, not Better Auth's. */
@Entity({ name: "organization_profile" })
export class OrganizationProfile {
    @PrimaryColumn({ type: "text", primaryKeyConstraintName: "organization_profile_pkey" })
    organizationId: string;

    @OneToOne(() => Organization, { onDelete: "CASCADE" })
    @JoinColumn({
        name: "organizationId",
        foreignKeyConstraintName: "organization_profile_organizationId_fkey",
    })
    organization?: Organization;

    @Column({ type: "text", array: true })
    industries: string[];

    /** Not asked for any more. */
    @Column({ type: "text", nullable: true })
    teamSize: string | null;

    @Column({ type: "text" })
    goal: string;

    @Column({ type: "text", nullable: true })
    source: string | null;

    @Column({ type: "text" })
    standards: string;

    @Column({ type: "text", nullable: true })
    preset: string | null;

    /** Shows sample projects and scripted answers, and never calls the model. */
    @Column({ type: "boolean", default: false })
    demo: boolean;

    @Column({ type: "timestamptz", default: () => "now()" })
    createdAt: Date;

    @Column({ type: "timestamptz", default: () => "now()" })
    updatedAt: Date;
}

export const organizationEntities = [Organization, Member, Invitation, OrganizationProfile];
