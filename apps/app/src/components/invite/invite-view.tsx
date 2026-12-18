import { useState, type FormEvent, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { MemberRole } from "@ouvrage/shared";
import { Button } from "@ouvrage/ui/button";
import { Field, FieldError, FieldLabel } from "@ouvrage/ui/field";
import type { IconName } from "@ouvrage/ui/icon";
import { Input } from "@ouvrage/ui/input";
import { Avatar, Badge } from "@ouvrage/ui/table";
import { NewPasswordFields } from "@/components/auth/new-password-fields";
import { LawCheck } from "@/components/common/law";
import { StepHeader } from "@/components/onboarding/step-header";

export type InviteDetails = {
    id: string;
    email: string;
    role: MemberRole;
    status: string;
    expired: boolean;
    organizationName: string;
    inviterName: string;
    hasAccount: boolean;
};

type Props = {
    invitation: InviteDetails | null;
    /** The signed-in user's address, or null when signed out. */
    signedInAs: string | null;
    onJoin: (input: { name: string; password: string }) => Promise<string | null>;
    onAccept: () => Promise<string | null>;
    onDecline: () => Promise<string | null>;
    onSignIn: () => void;
    onSwitchAccount: () => void;
    onGoToApp: () => void;
};

function Shell({
    title,
    lede,
    icon = "envelope",
    children,
}: {
    title: string;
    lede?: ReactNode;
    icon?: IconName;
    children?: ReactNode;
}) {
    return (
        <div className="flex w-full max-w-110 flex-col gap-8 short:gap-4">
            <StepHeader icon={icon} title={title} lede={lede} />
            {children}
        </div>
    );
}

/** Who the invitation is for, and under it the account in use when that is someone else. */
function InviteCard({
    invitation,
    badge,
    otherAccount,
}: {
    invitation: InviteDetails;
    badge?: ReactNode;
    otherAccount?: string;
}) {
    const { t } = useTranslation();
    return (
        <div data-enter className="overflow-hidden rounded-card border border-table-line">
            <Account
                email={invitation.email}
                note={t("team.invitedBy", { name: invitation.inviterName })}
                badge={badge}
            />
            {otherAccount && (
                <div className="border-t border-table-line bg-raised">
                    <Account email={otherAccount} note={t("invite.currentAccount")} />
                </div>
            )}
        </div>
    );
}

function Account({ email, note, badge }: { email: string; note: string; badge?: ReactNode }) {
    return (
        <div className="flex items-center gap-3.5 px-4 py-3.5 font-display short:py-2">
            <Avatar name={email} email={email} className="size-11 max-sm:hidden" />
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="text-[16px] font-semibold wrap-anywhere text-ink">{email}</span>
                <span className="text-sm font-medium text-muted">{note}</span>
            </div>
            {badge}
        </div>
    );
}

function Failure({ message }: { message: string | null }) {
    return message ? (
        <p role="alert" className="font-display text-help font-medium text-danger">
            {message}
        </p>
    ) : null;
}

/** Every state an emailed invitation link can land in, from signed out to the wrong account. */
export function InviteView(props: Props) {
    const { t } = useTranslation();
    const { invitation, signedInAs } = props;
    const [error, setError] = useState<string | null>(null);
    const [pending, setPending] = useState(false);

    const run = async (action: () => Promise<string | null>) => {
        setPending(true);
        setError(null);
        const failure = await action();
        setPending(false);
        setError(failure);
        return failure;
    };

    if (!invitation) {
        return (
            <Shell icon="envelope-cross" title={t("invite.unavailable")} lede={t("invite.missing")}>
                <Button data-enter size="lg" onClick={props.onGoToApp}>
                    {t("invite.goToApp")}
                </Button>
            </Shell>
        );
    }

    if (invitation.status !== "pending" || invitation.expired) {
        return (
            <Shell
                icon="envelope-cross"
                title={t("invite.unavailable")}
                lede={
                    invitation.status === "rejected"
                        ? t("invite.declined")
                        : invitation.expired && invitation.status === "pending"
                          ? t("invite.expired", { inviter: invitation.inviterName })
                          : t("invite.used")
                }
            >
                <InviteCard
                    invitation={invitation}
                    badge={
                        invitation.expired &&
                        invitation.status === "pending" && (
                            <Badge tone="negative" dot>
                                {t("team.expired")}
                            </Badge>
                        )
                    }
                />
                <Button data-enter size="lg" onClick={props.onGoToApp}>
                    {t("invite.goToApp")}
                </Button>
            </Shell>
        );
    }

    const title = t("invite.title", { workspace: invitation.organizationName });
    const badge = <Badge>{t(`roles.${invitation.role}`)}</Badge>;
    const isInvitee = signedInAs?.toLowerCase() === invitation.email.toLowerCase();

    if (signedInAs && !isInvitee) {
        return (
            <Shell
                title={title}
                lede={t(invitation.hasAccount ? "invite.wrongAccount" : "invite.wrongAccountNew")}
            >
                <InviteCard invitation={invitation} badge={badge} otherAccount={signedInAs} />
                <Button data-enter size="lg" onClick={props.onSwitchAccount}>
                    {t(invitation.hasAccount ? "invite.switchAccount" : "invite.switchToNew")}
                </Button>
            </Shell>
        );
    }

    if (isInvitee) {
        return (
            <Shell title={title}>
                <InviteCard invitation={invitation} badge={badge} />
                <Failure message={error} />
                <div data-enter className="flex flex-wrap-reverse gap-3">
                    <Button
                        variant="outline"
                        size="lg"
                        className="flex-1 basis-44"
                        disabled={pending}
                        onClick={() => void run(props.onDecline)}
                    >
                        {t("invite.decline")}
                    </Button>
                    <Button
                        size="lg"
                        className="flex-1 basis-44"
                        disabled={pending}
                        onClick={() => void run(props.onAccept)}
                    >
                        {t("invite.accept")}
                    </Button>
                </div>
            </Shell>
        );
    }

    if (invitation.hasAccount) {
        return (
            <Shell title={title} lede={t("invite.signInFirst")}>
                <InviteCard invitation={invitation} badge={badge} />
                <Button data-enter size="lg" onClick={props.onSignIn}>
                    {t("invite.signIn")}
                </Button>
            </Shell>
        );
    }

    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        void run(() =>
            props.onJoin({
                name: String(form.get("name") ?? "").trim(),
                password: String(form.get("password") ?? ""),
            }),
        );
    }

    return (
        <Shell title={title} lede={t("invite.createAccount")}>
            <InviteCard invitation={invitation} badge={badge} />
            <form onSubmit={submit} className="flex flex-col gap-4 short:gap-3">
                {/* Password managers save the new password under this address. */}
                <Input
                    type="email"
                    name="email"
                    value={invitation.email}
                    readOnly
                    autoComplete="username"
                    tabIndex={-1}
                    aria-hidden="true"
                    aria-label={t("auth.email")}
                    className="sr-only"
                />
                <Field
                    data-enter
                    name="name"
                    check={(value) => (value.trim() ? undefined : t("errors.blank"))}
                >
                    <FieldLabel>{t("auth.name")}</FieldLabel>
                    <Input
                        required
                        maxLength={120}
                        autoComplete="name"
                        placeholder={t("auth.namePlaceholder")}
                        onValueChange={() => setError(null)}
                    />
                    <FieldError />
                </Field>
                <NewPasswordFields label={t("auth.password")} onEdit={() => setError(null)} />
                <LawCheck />
                <Failure message={error} />
                <Button data-enter type="submit" size="lg" disabled={pending}>
                    {t("invite.join")}
                </Button>
            </form>
        </Shell>
    );
}
