import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import type { Person, ProjectDetails } from "@ouvrage/shared";
import { buttonClass } from "@ouvrage/ui/button";
import { Icon } from "@ouvrage/ui/icon";
import { Popover, PopoverContent, PopoverTrigger } from "@ouvrage/ui/popover";
import { Skeleton } from "@ouvrage/ui/skeleton";
import { Avatar, AvatarStack } from "@ouvrage/ui/table";
import { toast } from "@ouvrage/ui/toast";
import { SearchInput } from "@/components/common/search-input";
import { TickRow } from "@/components/common/tick-row";
import { useTRPC, useTRPCClient } from "@/trpc";

const has = (people: Person[], { email }: Person) => people.some((person) => person.email === email);

/** Who works on a project, and a list of the workspace to tick others in. It is saved as that list closes. */
export function ProjectPeople({ project: { id, people } }: { project: ProjectDetails }) {
    const { t } = useTranslation();
    const trpc = useTRPC();
    const client = useTRPCClient();
    const queryClient = useQueryClient();
    /** Who is ticked while the list is open. */
    const [ticked, setTicked] = useState<Person[] | null>(null);
    const save = useMutation({
        scope: { id: `people:${id}` },
        mutationFn: (next: Person[]) =>
            client.projects.setPeople.mutate({
                id,
                add: next.filter((person) => !has(people, person)).map(({ email }) => email),
                remove: people.filter((person) => !has(next, person)).map(({ email }) => email),
            }),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: trpc.projects.pathKey() }),
        onError: () => toast.error(t("common.tryAgain")),
    });
    const shown = ticked ?? (save.isPending ? save.variables : people);
    function close() {
        setTicked(null);
        if (!ticked) return;
        if (ticked.length !== people.length || ticked.some((person) => !has(people, person)))
            save.mutate(ticked);
    }
    return (
        <Popover open={ticked !== null} onOpenChange={(open) => (open ? setTicked(shown) : close())}>
            <PopoverTrigger
                aria-label={t("projects.people.open", { count: shown.length })}
                className={buttonClass("ghost", "md", "gap-2 px-2 data-open:bg-hover")}
            >
                <AvatarStack people={shown} />
                <Icon name="person-add" className="text-ink-soft" />
            </PopoverTrigger>
            <PopoverContent
                align="end"
                sideOffset={6}
                aria-label={t("projects.people.title")}
                className="flex w-84 flex-col gap-2 p-0"
            >
                <Choices chosen={shown} onChange={setTicked} />
            </PopoverContent>
        </Popover>
    );
}

function Choices({ chosen, onChange }: { chosen: Person[]; onChange: (people: Person[]) => void }) {
    const { t } = useTranslation();
    const trpc = useTRPC();
    const [typed, setTyped] = useState("");
    /** Those already on it come first, and stay in place while they are ticked and unticked. */
    const [first] = useState(chosen);
    const { data: team, isError } = useQuery(trpc.organizations.team.queryOptions());
    const others = team?.members.filter((member) => !has(first, member)) ?? [];
    const titles = new Map(team?.members.map(({ email, jobTitle }) => [email, jobTitle]));
    const needle = typed.trim().toLowerCase();
    const listed = [...first, ...others].filter(({ name, email }) =>
        `${name}\n${email}`.toLowerCase().includes(needle),
    );
    return (
        <>
            <div className="flex flex-col gap-3 px-4 pt-4">
                <div className="flex flex-col gap-0.5">
                    <h2 className="text-[15px] leading-5 font-bold text-ink">{t("projects.people.title")}</h2>
                    <p className="text-[13px] leading-4.5 font-medium text-pretty text-muted">
                        {t("projects.people.lede")}
                    </p>
                </div>
                <SearchInput label={t("team.search")} value={typed} onValueChange={setTyped} />
            </div>
            <ul
                aria-label={t("projects.people.title")}
                aria-busy={!team && !isError}
                className="relative flex max-h-72 flex-col overflow-y-auto px-2"
            >
                {listed.map(({ name, email }) => {
                    const person = { name, email };
                    return (
                        <TickRow
                            key={email}
                            name={name}
                            note={titles.get(email) ?? email}
                            lead={<Avatar {...person} className="size-8 text-[11px]" />}
                            checked={has(chosen, person)}
                            onCheckedChange={(on) =>
                                onChange(
                                    on
                                        ? [...chosen, person]
                                        : chosen.filter((other) => other.email !== email),
                                )
                            }
                        />
                    );
                })}
                {!team &&
                    !isError &&
                    ["w-32", "w-40"].map((width) => (
                        <li key={width} className="flex min-h-11 items-center gap-3 px-2">
                            <Skeleton className="size-8 rounded-full" />
                            <Skeleton className={width} />
                        </li>
                    ))}
                {(isError || (team && !listed.length)) && (
                    <li className="px-2 py-3 text-sm font-medium text-muted">
                        {t(isError ? "team.failed" : "team.empty")}
                    </li>
                )}
            </ul>
            <div className="border-t border-table-line p-1.5">
                <Link
                    to="/team"
                    className={buttonClass(
                        "ghost",
                        "md",
                        "w-full justify-start gap-2.5 px-2.5 text-sm tracking-normal",
                    )}
                >
                    <Icon name="people" className="text-ink-soft" />
                    {t("projects.people.team")}
                </Link>
            </div>
        </>
    );
}
