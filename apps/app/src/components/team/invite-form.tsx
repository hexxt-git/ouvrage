import { useState, type FormEvent, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@ouvrage/ui/button";
import { toast } from "@ouvrage/ui/toast";
import { authClient } from "@/libs/auth-client";
import { errorMessage } from "@/libs/errors";
import { PeopleTable, withEmails, type Person } from "./people-table";

/** Invites each person to the active workspace; Better Auth checks the caller may and sends the emails. */
export function InviteForm({
    onSent,
    actions,
    submitLabel,
}: {
    onSent?: (count: number) => void;
    /** Extra buttons beside the submit one; `done` once everyone listed has been invited. */
    actions?: (done: boolean) => ReactNode;
    submitLabel?: string;
}) {
    const { t } = useTranslation();
    const [people, setPeople] = useState<Person[]>([]);
    const [draft, setDraft] = useState("");
    const [pending, setPending] = useState(false);
    const done = people.length > 0 && people.every((person) => person.sent) && !draft.trim();

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const all = withEmails(people, draft);
        const invited = all.filter((person) => !person.sent);
        setPeople(all);
        setDraft("");
        setPending(true);
        let sent = 0;
        for (const { email, role } of invited) {
            const result = await authClient.organization.inviteMember({ email, role });
            const outcome: Person = result.error
                ? { email, role, error: errorMessage(t, result.error, { email }) }
                : { email, role, sent: true };
            if (outcome.sent) sent += 1;
            setPeople((current) => current.map((person) => (person.email === email ? outcome : person)));
        }
        setPending(false);
        if (sent < invited.length)
            toast.error(t("inviteDialog.partial", { sent, count: invited.length }), {
                description: t("inviteDialog.partialHint"),
            });
        else toast.success(t("inviteDialog.sent", { count: sent }));
        if (sent) onSent?.(sent);
    }

    return (
        <form onSubmit={submit} className="flex flex-col gap-5">
            <PeopleTable people={people} onPeopleChange={setPeople} draft={draft} onDraftChange={setDraft} />
            <div data-enter className="grid gap-3 max-sm:*:first:order-last sm:grid-cols-2">
                {actions?.(done)}
                <Button type="submit" size="lg" disabled={pending}>
                    {submitLabel ?? t("inviteDialog.send")}
                </Button>
            </div>
        </form>
    );
}
