import { Column, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from "typeorm";
import { User } from "./auth.js";
import { Document } from "./document.js";
import { Organization } from "./organization.js";

/** One call to the model and what it cost. */
@Entity({ name: "agent_run" })
export class AgentRun {
    @PrimaryGeneratedColumn("uuid", { primaryKeyConstraintName: "agent_run_pkey" })
    id: string;

    /** Null for what is read during onboarding, before the workspace exists. */
    @Index("agent_run_organizationId_idx")
    @Column({ type: "text", nullable: true })
    organizationId: string | null;

    @ManyToOne(() => Organization, { onDelete: "CASCADE" })
    @JoinColumn({ name: "organizationId", foreignKeyConstraintName: "agent_run_organizationId_fkey" })
    organization?: Organization;

    /** What it was for: a method of `Agent`. */
    @Column({ type: "text" })
    purpose: string;

    @Column({ type: "text" })
    model: string;

    @Column({ type: "int" })
    inputTokens: number;

    @Column({ type: "int" })
    outputTokens: number;

    @Column({ type: "double precision" })
    costUsd: number;

    @Index("agent_run_createdAt_idx")
    @Column({ type: "timestamptz", default: () => "now()" })
    createdAt: Date;
}

/** A file or a note of the company's knowledge base. */
@Entity({ name: "source" })
@Index("source_organizationId_idx", ["organizationId"])
export class Source {
    @PrimaryGeneratedColumn("uuid", { primaryKeyConstraintName: "source_pkey" })
    id: string;

    @Column({ type: "text" })
    organizationId: string;

    @ManyToOne(() => Organization, { onDelete: "CASCADE" })
    @JoinColumn({ name: "organizationId", foreignKeyConstraintName: "source_organizationId_fkey" })
    organization?: Organization;

    /** The projects it is tagged with; a sample's id in a demo workspace. */
    @Column({ type: "text", array: true, default: "{}" })
    projectIds: string[];

    @Column({ type: "text" })
    title: string;

    /** Where its file is stored; null for a note, like the three after it. */
    @Column({ type: "text", nullable: true })
    key: string | null;

    @Column({ type: "text", nullable: true })
    fileName: string | null;

    @Column({ type: "text", nullable: true })
    mime: string | null;

    @Column({ type: "int", nullable: true })
    size: number | null;

    /** One of `SOURCE_STATUSES`. */
    @Column({ type: "text", default: "ready" })
    status: string;

    /** What the agent read in it, or the note itself. */
    @Column({ type: "text", default: "" })
    markdown: string;

    @Column({ type: "text", default: "" })
    summary: string;

    @Index("source_createdById_idx")
    @Column({ type: "text", nullable: true })
    createdById: string | null;

    @ManyToOne(() => User, { onDelete: "SET NULL" })
    @JoinColumn({ name: "createdById", foreignKeyConstraintName: "source_createdById_fkey" })
    createdBy?: User;

    @Column({ type: "timestamptz", default: () => "now()" })
    createdAt: Date;

    @Column({ type: "timestamptz", default: () => "now()" })
    updatedAt: Date;
}

/** Something the review found in a document (`ReviewIssue`). */
@Entity({ name: "document_issue" })
@Index("document_issue_documentId_idx", ["documentId"])
export class DocumentIssue {
    @PrimaryGeneratedColumn("uuid", { primaryKeyConstraintName: "document_issue_pkey" })
    id: string;

    @Column({ type: "uuid" })
    documentId: string;

    @ManyToOne(() => Document, { onDelete: "CASCADE" })
    @JoinColumn({ name: "documentId", foreignKeyConstraintName: "document_issue_documentId_fkey" })
    document?: Document;

    @Column({ type: "text" })
    category: string;

    @Column({ type: "text", nullable: true })
    quote: string | null;

    @Column({ type: "text" })
    section: string;

    @Column({ type: "text" })
    summary: string;

    @Column({ type: "text" })
    explanation: string;

    @Column({ type: "text", nullable: true })
    /** No longer used. */
    suggestion: string | null;

    @Column({ type: "jsonb", nullable: true })
    against: object | null;

    @Column({ type: "boolean", default: false })
    dismissed: boolean;

    /** `ReviewIssue["rule"]` */
    @Column({ type: "text", nullable: true })
    rule: string | null;

    @Column({ type: "timestamptz", default: () => "now()" })
    createdAt: Date;
}

/** What the agent reads of a company's website while its first admin goes through onboarding. One per person. */
@Entity({ name: "company_research" })
export class CompanyResearch {
    @PrimaryGeneratedColumn("uuid", { primaryKeyConstraintName: "company_research_pkey" })
    id: string;

    @Index("company_research_userId_key", { unique: true })
    @Column({ type: "text" })
    userId: string;

    @ManyToOne(() => User, { onDelete: "CASCADE" })
    @JoinColumn({ name: "userId", foreignKeyConstraintName: "company_research_userId_fkey" })
    user?: User;

    @Column({ type: "text" })
    website: string;

    /** `Research["status"]` */
    @Column({ type: "text", default: "reading" })
    status: string;

    @Column({ type: "text", array: true, default: "{}" })
    pages: string[];

    /** `Research["company"]` */
    @Column({ type: "jsonb", nullable: true })
    company: object | null;

    @Column({ type: "timestamptz", default: () => "now()" })
    createdAt: Date;
}

export const agentEntities = [AgentRun, Source, DocumentIssue, CompanyResearch];
