import { Column, Entity, Index, JoinColumn, ManyToOne, PrimaryColumn } from "typeorm";

/** Better Auth's tables. The adapter reads and writes them with raw SQL: a column mismatch fails at sign-in. */

@Entity({ name: "user" })
export class User {
    @PrimaryColumn({ type: "text", primaryKeyConstraintName: "user_pkey" })
    id: string;

    @Column({ type: "text" })
    name: string;

    @Index("user_email_key", { unique: true })
    @Column({ type: "text" })
    email: string;

    @Column({ type: "boolean", default: false })
    emailVerified: boolean;

    @Column({ type: "text", nullable: true })
    image: string | null;

    @Column({ type: "timestamptz", default: () => "now()" })
    createdAt: Date;

    @Column({ type: "timestamptz", default: () => "now()" })
    updatedAt: Date;
}

@Entity({ name: "session" })
export class Session {
    @PrimaryColumn({ type: "text", primaryKeyConstraintName: "session_pkey" })
    id: string;

    @Index("session_token_key", { unique: true })
    @Column({ type: "text" })
    token: string;

    @Index("session_userId_idx")
    @Column({ type: "text" })
    userId: string;

    @ManyToOne(() => User, { onDelete: "CASCADE" })
    @JoinColumn({ name: "userId", foreignKeyConstraintName: "session_userId_fkey" })
    user?: User;

    @Column({ type: "timestamptz" })
    expiresAt: Date;

    @Column({ type: "text", nullable: true })
    ipAddress: string | null;

    @Column({ type: "text", nullable: true })
    userAgent: string | null;

    /** The workspace this session works in; set by the organization plugin. */
    @Column({ type: "text", nullable: true })
    activeOrganizationId: string | null;

    @Column({ type: "timestamptz", default: () => "now()" })
    createdAt: Date;

    @Column({ type: "timestamptz", default: () => "now()" })
    updatedAt: Date;
}

@Entity({ name: "account" })
export class Account {
    @PrimaryColumn({ type: "text", primaryKeyConstraintName: "account_pkey" })
    id: string;

    @Column({ type: "text" })
    accountId: string;

    @Column({ type: "text" })
    providerId: string;

    @Index("account_userId_idx")
    @Column({ type: "text" })
    userId: string;

    @ManyToOne(() => User, { onDelete: "CASCADE" })
    @JoinColumn({ name: "userId", foreignKeyConstraintName: "account_userId_fkey" })
    user?: User;

    @Column({ type: "text", nullable: true })
    accessToken: string | null;

    @Column({ type: "text", nullable: true })
    refreshToken: string | null;

    @Column({ type: "text", nullable: true })
    idToken: string | null;

    @Column({ type: "timestamptz", nullable: true })
    accessTokenExpiresAt: Date | null;

    @Column({ type: "timestamptz", nullable: true })
    refreshTokenExpiresAt: Date | null;

    @Column({ type: "text", nullable: true })
    scope: string | null;

    @Column({ type: "text", nullable: true })
    password: string | null;

    @Column({ type: "timestamptz", default: () => "now()" })
    createdAt: Date;

    @Column({ type: "timestamptz", default: () => "now()" })
    updatedAt: Date;
}

@Entity({ name: "verification" })
export class Verification {
    @PrimaryColumn({ type: "text", primaryKeyConstraintName: "verification_pkey" })
    id: string;

    @Index("verification_identifier_idx")
    @Column({ type: "text" })
    identifier: string;

    @Column({ type: "text" })
    value: string;

    @Column({ type: "timestamptz" })
    expiresAt: Date;

    @Column({ type: "timestamptz", default: () => "now()" })
    createdAt: Date;

    @Column({ type: "timestamptz", default: () => "now()" })
    updatedAt: Date;
}

/** `lastRequest` is the start of the current window, in ms. */
@Entity({ name: "rateLimit" })
export class RateLimit {
    @PrimaryColumn({ type: "text", primaryKeyConstraintName: "rateLimit_pkey" })
    id: string;

    @Index("rateLimit_key_key", { unique: true })
    @Column({ type: "text" })
    key: string;

    @Column({ type: "integer" })
    count: number;

    @Column({ type: "bigint" })
    lastRequest: string;
}

export const authEntities = [User, Session, Account, Verification, RateLimit];
