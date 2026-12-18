import { Check, Column, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from "typeorm";
import { DOCUMENT_KINDS, type DocumentKind } from "@ouvrage/shared";
import { User } from "./auth.js";

@Entity({ name: "document" })
@Check("document_kind_check", `"kind" IN (${DOCUMENT_KINDS.map((kind) => `'${kind}'`).join(", ")})`)
export class Document {
    @PrimaryGeneratedColumn("uuid", { primaryKeyConstraintName: "document_pkey" })
    id: string;

    @Index("document_ownerId_idx")
    @Column({ type: "text" })
    ownerId: string;

    @ManyToOne(() => User, { onDelete: "CASCADE" })
    @JoinColumn({ name: "ownerId", foreignKeyConstraintName: "document_ownerId_fkey" })
    owner?: User;

    @Column({ type: "text" })
    title: string;

    @Column({ type: "text" })
    kind: DocumentKind;

    @Column({ type: "timestamptz", default: () => "now()" })
    createdAt: Date;

    @Column({ type: "timestamptz", default: () => "now()" })
    updatedAt: Date;
}

export const appEntities = [Document];
