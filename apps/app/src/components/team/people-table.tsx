import { useRef } from "react";
import { useTranslation } from "react-i18next";
import { INVITES_PER_REQUEST, isEmail, MEMBER_ROLES, type MemberRole } from "@ouvrage/shared";
import { Button } from "@ouvrage/ui/button";
import { cn } from "@ouvrage/ui/cn";
import { Field, FieldError, FieldLabel } from "@ouvrage/ui/field";
import { Icon } from "@ouvrage/ui/icon";
import { Input } from "@ouvrage/ui/input";
import { SegmentedControl, SegmentedControlItem } from "@ouvrage/ui/segmented-control";
import {
    Avatar,
    Badge,
    Table,
    TableCard,
    TableCell,
    TableEmpty,
    TableHead,
    TableHeader,
    TableRow,
    TableToolbar,
} from "@ouvrage/ui/table";

export type Person = {
    email: string;
    role: MemberRole;
    /** Why their invitation wasn't sent. */
    error?: string;
    /** Their invitation went out: the row only tells so. */
    sent?: boolean;
};

/** Splits a typed or pasted list, reading `Amina Haddad <amina@company.dz>` as mail apps copy it. */
function parseEmails(text: string) {
    const all = [
        ...new Set(
            text
                .replace(/[^,;\n<>]*<([^<>\s]+@[^<>\s]+)>/g, " $1 ")
                .split(/[\s,;]+/)
                .filter(Boolean)
                .map((part) => part.toLowerCase()),
        ),
    ];
    return { valid: all.filter(isEmail), invalid: all.filter((part) => !isEmail(part)) };
}

/** `people` plus the addresses in `text` that it doesn't have yet, as members. */
export function withEmails(people: Person[], text: string): Person[] {
    const added = parseEmails(text).valid.filter((email) => !people.some((person) => person.email === email));
    return [...people, ...added.map((email): Person => ({ email, role: "member" }))];
}

/** Who to invite, each with their own role. `draft` is the text still in the email field. */
export function PeopleTable({
    people,
    onPeopleChange,
    draft,
    onDraftChange,
}: {
    people: Person[];
    onPeopleChange: (people: Person[]) => void;
    draft: string;
    onDraftChange: (draft: string) => void;
}) {
    const { t } = useTranslation();
    const input = useRef<HTMLInputElement>(null);

    /** Moves the valid addresses to the table; what needs fixing stays in the field. */
    function add(text: string) {
        onPeopleChange(withEmails(people, text));
        onDraftChange(parseEmails(text).invalid.join(", "));
    }

    /** Add or Enter: the field also says what is wrong with what it keeps. */
    function addDraft() {
        add(draft);
        if (!draft.trim() || parseEmails(draft).invalid.length) input.current?.checkValidity();
        input.current?.focus();
    }

    const patch = (email: string, role: MemberRole) =>
        onPeopleChange(people.map((person) => (person.email === email ? { email, role } : person)));

    return (
        <TableCard data-enter className="flex-none overflow-hidden">
            <TableToolbar className="p-3">
                <Field
                    name="emails"
                    className="flex-1"
                    check={(value) => {
                        const { invalid } = parseEmails(value);
                        if (invalid.length) return t("inviteDialog.invalid", { emails: invalid.join(", ") });
                        const count = withEmails(people, value).filter((person) => !person.sent).length;
                        if (!count) return t("inviteDialog.none");
                        if (count > INVITES_PER_REQUEST)
                            return t("inviteDialog.tooMany", { count: INVITES_PER_REQUEST });
                    }}
                >
                    <FieldLabel className="sr-only">{t("inviteDialog.emails")}</FieldLabel>
                    <div className="flex gap-3">
                        <Input
                            ref={input}
                            inputMode="email"
                            autoComplete="off"
                            autoCapitalize="none"
                            spellCheck={false}
                            placeholder={t("inviteDialog.emailsPlaceholder")}
                            value={draft}
                            className="min-w-0 flex-1 border-table-line"
                            onValueChange={(value) =>
                                /[\s,;]$/.test(value) && parseEmails(value).valid.length
                                    ? add(value)
                                    : onDraftChange(value)
                            }
                            onPaste={(event) => {
                                // The field is one line: it would join the addresses of a pasted column.
                                const text = event.clipboardData.getData("text");
                                if (!parseEmails(text).valid.length) return;
                                event.preventDefault();
                                add(`${draft} ${text}`);
                            }}
                            onKeyDown={(event) => {
                                if (event.key !== "Enter" || !draft.trim()) return;
                                event.preventDefault();
                                addDraft();
                            }}
                        />
                        <Button variant="outline" size="lg" className="max-sm:px-4" onClick={addDraft}>
                            {t("inviteDialog.add")}
                        </Button>
                    </div>
                    <FieldError />
                </Field>
            </TableToolbar>
            {/* A fixed height: the page doesn't move as people are added. The cut row shows it scrolls. */}
            <div className="flex h-64 flex-col">
                <Table aria-label={t("inviteDialog.people")}>
                    <TableHead>
                        <tr>
                            <TableHeader className="h-10 w-full max-sm:px-3">
                                {t("inviteDialog.person")}
                            </TableHeader>
                            <TableHeader className="h-10 min-w-39 px-0 max-sm:hidden">
                                {t("team.role")}
                            </TableHeader>
                            <TableHeader className="h-10">
                                <span className="sr-only">{t("team.columns.actions")}</span>
                            </TableHeader>
                        </tr>
                    </TableHead>
                    <tbody>
                        {people.map(({ email, role, error, sent }) => (
                            <TableRow key={email}>
                                <TableCell className="h-16 w-full max-w-0 py-2 max-sm:px-3">
                                    <div className="flex items-center gap-3.5">
                                        <Avatar name={email} email={email} className="max-sm:hidden" />
                                        <div className="flex min-w-0 flex-col gap-0.5">
                                            <span className="truncate font-semibold" title={email}>
                                                {email}
                                            </span>
                                            <span
                                                className={cn(
                                                    "text-[13px] font-medium text-muted",
                                                    error ? "text-danger" : "truncate",
                                                )}
                                            >
                                                {error ?? t(`roleDescriptions.${role}`)}
                                            </span>
                                            <div className="mt-1.5 sm:hidden">
                                                {sent ? (
                                                    <SentBadge role={role} />
                                                ) : (
                                                    <RoleSwitch
                                                        email={email}
                                                        role={role}
                                                        onRoleChange={patch}
                                                    />
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                </TableCell>
                                <TableCell className="h-16 px-0 max-sm:hidden">
                                    {sent ? (
                                        <SentBadge role={role} />
                                    ) : (
                                        <RoleSwitch email={email} role={role} onRoleChange={patch} />
                                    )}
                                </TableCell>
                                <TableCell className="h-16 px-3">
                                    {!sent && (
                                        <Button
                                            variant="ghost"
                                            aria-label={t("inviteDialog.removePerson", { email })}
                                            className="size-9.5 px-0 text-muted hover:bg-ink/6 hover:text-ink"
                                            onClick={() => {
                                                onPeopleChange(
                                                    people.filter((person) => person.email !== email),
                                                );
                                                input.current?.focus();
                                            }}
                                        >
                                            <Icon name="add" className="rotate-45" />
                                        </Button>
                                    )}
                                </TableCell>
                            </TableRow>
                        ))}
                        {!people.length && (
                            <TableEmpty colSpan={3}>
                                {t("inviteDialog.empty", { count: INVITES_PER_REQUEST })}
                            </TableEmpty>
                        )}
                    </tbody>
                </Table>
            </div>
        </TableCard>
    );
}

function SentBadge({ role }: { role: MemberRole }) {
    const { t } = useTranslation();
    return (
        <span className="flex items-center gap-2">
            <Badge>{t(`roles.${role}`)}</Badge>
            <Badge tone="positive" dot>
                {t("inviteDialog.sentBadge")}
            </Badge>
        </span>
    );
}

function RoleSwitch({
    email,
    role,
    onRoleChange,
}: {
    email: string;
    role: MemberRole;
    onRoleChange: (email: string, role: MemberRole) => void;
}) {
    const { t } = useTranslation();
    return (
        <SegmentedControl
            aria-label={t("inviteDialog.roleOf", { email })}
            value={role}
            onValueChange={(value) => value && onRoleChange(email, value as MemberRole)}
            className="bg-ink/6"
        >
            {MEMBER_ROLES.toReversed().map((value) => (
                <SegmentedControlItem key={value} value={value} className="h-9 w-auto px-3.5 text-[13px]">
                    {t(`roles.${value}`)}
                </SegmentedControlItem>
            ))}
        </SegmentedControl>
    );
}
