import { Column, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from "typeorm";
import { User } from "./auth.js";
import { Document } from "./document.js";
import { Organization } from "./organization.js";

/**
 * The audit of a document that was brought in from a file. What the model read is kept (`proposals`, `fields`); the
 * report is worked out from it and the facts on every read, so a change of rules or facts never needs the model again.
 */
@Entity({ name: "document_audit" })
@Index("document_audit_organizationId_createdAt_idx", ["organizationId", "createdAt"])
export class DocumentAudit {
    @PrimaryGeneratedColumn("uuid", { primaryKeyConstraintName: "document_audit_pkey" })
    id: string;

    @Column({ type: "text" })
    organizationId: string;

    @ManyToOne(() => Organization, { onDelete: "CASCADE" })
    @JoinColumn({ name: "organizationId", foreignKeyConstraintName: "document_audit_organizationId_fkey" })
    organization?: Organization;

    /** Null for those made before audits belonged to documents: nothing shows them. */
    @Index("document_audit_documentId_key", { unique: true })
    @Column({ type: "uuid", nullable: true })
    documentId: string | null;

    @ManyToOne(() => Document, { onDelete: "CASCADE" })
    @JoinColumn({ name: "documentId", foreignKeyConstraintName: "document_audit_documentId_fkey" })
    document?: Document;

    @Index("document_audit_createdById_idx")
    @Column({ type: "text", nullable: true })
    createdById: string | null;

    @ManyToOne(() => User, { onDelete: "SET NULL" })
    @JoinColumn({ name: "createdById", foreignKeyConstraintName: "document_audit_createdById_fkey" })
    createdBy?: User;

    /** The file's name, as it was uploaded. */
    @Column({ type: "text" })
    name: string;

    @Column({ type: "text" })
    key: string;

    @Column({ type: "text" })
    mime: string;

    @Column({ type: "int" })
    size: number;

    /** One of `AUDIT_STATUSES`. */
    @Column({ type: "text", default: "reading" })
    status: string;

    /** Unused: the document has its own. */
    @Column({ type: "text", nullable: true })
    title: string | null;

    /** The text that was read, which people may have changed since. */
    @Column({ type: "text", default: "" })
    markdown: string;

    /** What reading the file left out, in the language of whoever uploaded it. */
    @Column({ type: "text", nullable: true })
    incomplete: string | null;

    /** `AuditFactProposals` */
    @Column({ type: "jsonb", default: {} })
    proposals: object;

    /** `AuditFieldsFound` */
    @Column({ type: "jsonb", default: {} })
    fields: object;

    /** `AuditFacts` as people confirmed them; null until they do. */
    @Column({ type: "jsonb", nullable: true })
    facts: object | null;

    @Column({ type: "timestamptz", default: () => "now()" })
    createdAt: Date;

    /** Also the beat of the reading: one that stays silent was cut off. */
    @Column({ type: "timestamptz", default: () => "now()" })
    updatedAt: Date;
}

export const auditEntities = [DocumentAudit];
