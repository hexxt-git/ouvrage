import type { AssistantMessage, DocumentSettings } from "@ouvrage/shared";
import { Column, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from "typeorm";
import { User } from "./auth.js";
import { Project } from "./project.js";

@Entity({ name: "document" })
@Index("document_projectId_updatedAt_idx", ["projectId", "updatedAt"])
export class Document {
    @PrimaryGeneratedColumn("uuid", { primaryKeyConstraintName: "document_pkey" })
    id: string;

    @Column({ type: "uuid" })
    projectId: string;

    @ManyToOne(() => Project, { onDelete: "CASCADE" })
    @JoinColumn({ name: "projectId", foreignKeyConstraintName: "document_projectId_fkey" })
    project?: Project;

    @Column({ type: "text" })
    title: string;

    /** One of `DOCUMENT_KINDS`. */
    @Column({ type: "text" })
    kind: string;

    /** One of `DOCUMENT_STATUSES`. */
    @Column({ type: "text", default: "draft" })
    status: string;

    /** What is settled about it besides its text. */
    @Column({ type: "jsonb", default: () => "'{}'" })
    details: DocumentSettings;

    @Column({ type: "text" })
    markdown: string;

    /** Goes up with every change of the text, so that a save based on an older one is noticed. */
    @Column({ type: "int", default: 1 })
    revision: number;

    /** The conversation with the assistant, with what became of the edits it proposed. */
    @Column({ type: "jsonb", default: () => "'[]'" })
    messages: AssistantMessage[];

    /** Unused: no longer read or written. */
    @Column({ type: "jsonb", default: () => "'[]'" })
    suggestions: string[];

    /**
     * The latest moment the review is to read it; it does sooner once the text has rested (`store/reviews.ts`).
     * Null when the text it read last is the one there is.
     */
    @Index("document_reviewDueAt_idx")
    @Column({ type: "timestamptz", nullable: true })
    reviewDueAt: Date | null;

    /** The revision the review read last. */
    @Column({ type: "int", nullable: true })
    reviewedRevision: number | null;

    /** The text it read last, to tell which sections changed since; null when all of it is to be read. */
    @Column({ type: "text", nullable: true })
    reviewedText: string | null;

    /** The text the assistant's last answer was about, to tell what people changed since. */
    @Column({ type: "text", nullable: true })
    answeredText: string | null;

    /** When the first edit since the last version was made; null when that version is the text as it stands. */
    @Column({ type: "timestamptz", nullable: true })
    pendingSince: Date | null;

    /** Who edited it since the last version. */
    @Column({ type: "text", array: true, default: () => "'{}'" })
    pendingEditorIds: string[];

    @Index("document_updatedById_idx")
    @Column({ type: "text", nullable: true })
    updatedById: string | null;

    @ManyToOne(() => User, { onDelete: "SET NULL" })
    @JoinColumn({ name: "updatedById", foreignKeyConstraintName: "document_updatedById_fkey" })
    updatedBy?: User;

    /** The last change of the text. */
    @Column({ type: "timestamptz", default: () => "now()" })
    updatedAt: Date;

    @Column({ type: "timestamptz", default: () => "now()" })
    createdAt: Date;
}

/** The text of a document as it was left at some point. */
@Entity({ name: "document_version" })
@Index("document_version_documentId_savedAt_idx", ["documentId", "savedAt"])
export class DocumentVersion {
    @PrimaryGeneratedColumn("uuid", { primaryKeyConstraintName: "document_version_pkey" })
    id: string;

    @Column({ type: "uuid" })
    documentId: string;

    @ManyToOne(() => Document, { onDelete: "CASCADE" })
    @JoinColumn({ name: "documentId", foreignKeyConstraintName: "document_version_documentId_fkey" })
    document?: Document;

    @Column({ type: "text" })
    markdown: string;

    @Column({ type: "text", array: true, default: () => "'{}'" })
    editorIds: string[];

    @Column({ type: "timestamptz", default: () => "now()" })
    savedAt: Date;
}

export const documentEntities = [Document, DocumentVersion];
