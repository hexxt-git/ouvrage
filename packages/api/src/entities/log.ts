import { Column, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from "typeorm";
import { User } from "./auth.js";
import { Organization } from "./organization.js";

/** What happened in a workspace. Names are copied in, so an entry reads the same after a rename or removal. */
@Entity({ name: "audit_log" })
@Index("audit_log_organizationId_id_idx", ["organizationId", "id"])
export class AuditLog {
    /** Counts up, so it is both the order of the log and its page cursor. */
    @PrimaryGeneratedColumn("increment", { type: "bigint", primaryKeyConstraintName: "audit_log_pkey" })
    id: string;

    @Column({ type: "text" })
    organizationId: string;

    @ManyToOne(() => Organization, { onDelete: "CASCADE" })
    @JoinColumn({ name: "organizationId", foreignKeyConstraintName: "audit_log_organizationId_fkey" })
    organization?: Organization;

    @Index("audit_log_actorId_idx")
    @Column({ type: "text", nullable: true })
    actorId: string | null;

    @ManyToOne(() => User, { onDelete: "SET NULL" })
    @JoinColumn({ name: "actorId", foreignKeyConstraintName: "audit_log_actorId_fkey" })
    actor?: User;

    @Column({ type: "text" })
    actorName: string;

    /** One of `LOG_ACTIONS`. */
    @Column({ type: "text" })
    action: string;

    /** The name of what was acted on, when there is one. */
    @Column({ type: "text", nullable: true })
    subject: string | null;

    @Column({ type: "timestamptz", default: () => "now()" })
    createdAt: Date;
}

export const logEntities = [AuditLog];
