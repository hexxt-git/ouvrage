import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import {
    AUDIT_FACTS,
    type AuditDetail,
    type AuditFactDef,
    type AuditFactId,
    type AuditFacts,
} from "@ouvrage/shared";
import { Button } from "@ouvrage/ui/button";
import { Field, FieldLabel } from "@ouvrage/ui/field";
import { Input } from "@ouvrage/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@ouvrage/ui/select";
import { toast } from "@ouvrage/ui/toast";
import { FormError } from "@/components/common/form-error";
import { useTRPC } from "@/trpc";

const UNKNOWN = "unknown";

/** What a select holds for a fact: its value, "true"/"false", or unknown. */
const selected = (facts: AuditFacts, id: AuditFactId) => {
    const value = facts[id];
    return value === null || value === undefined ? UNKNOWN : String(value);
};

function FactInput({
    def,
    facts,
    onChange,
}: {
    def: AuditFactDef;
    facts: AuditFacts;
    onChange: (value: AuditFacts[AuditFactId]) => void;
}) {
    const { t } = useTranslation();
    const label = t(`audit.facts.labels.${def.id}`);
    if (def.type === "number")
        return (
            <Input
                type="number"
                inputMode="decimal"
                min={0}
                step="any"
                value={facts[def.id] == null ? "" : String(facts[def.id])}
                onValueChange={(typed) => onChange(typed === "" ? null : Number(typed))}
                className="tabular-nums"
            />
        );
    const choices: [string, string][] =
        def.type === "yesNo"
            ? [
                  ["true", t("audit.facts.yes")],
                  ["false", t("audit.facts.no")],
              ]
            : def.choices.map((choice) => [choice, t(`audit.facts.choices.${def.id}.${choice}` as never)]);
    return (
        <Select
            value={selected(facts, def.id)}
            onValueChange={(value) => {
                if (value === null) return;
                onChange(
                    value === UNKNOWN ? null : def.type === "yesNo" ? value === "true" : (value as never),
                );
            }}
        >
            <SelectTrigger aria-label={label} className="w-full">
                <SelectValue />
            </SelectTrigger>
            <SelectContent>
                <SelectItem value={UNKNOWN}>{t("audit.facts.unknown")}</SelectItem>
                {choices.map(([value, text]) => (
                    <SelectItem key={value} value={value}>
                        {text}
                    </SelectItem>
                ))}
            </SelectContent>
        </Select>
    );
}

/** The facts of the purchase, as the AI proposed them or as they were confirmed; confirming them redoes the report. */
export function FactsForm({ audit }: { audit: AuditDetail }) {
    const { t } = useTranslation();
    const trpc = useTRPC();
    const queryClient = useQueryClient();
    const [facts, setFacts] = useState<AuditFacts>(audit.facts);
    const confirm = useMutation(
        trpc.audits.confirm.mutationOptions({
            onSuccess: async () => {
                await queryClient.invalidateQueries({ queryKey: trpc.audits.pathKey() });
                toast.success(t("audit.facts.saved"));
            },
        }),
    );
    return (
        <form
            className="flex flex-col gap-4"
            onSubmit={(event) => {
                event.preventDefault();
                confirm.mutate({ documentId: audit.document.id, facts });
            }}
        >
            <p className="text-help text-muted">
                {t(audit.confirmed ? "audit.facts.confirmed" : "audit.facts.proposed")}
            </p>
            {AUDIT_FACTS.map((def) => {
                const proposal = audit.proposals[def.id];
                return (
                    <Field key={def.id} className="flex flex-col gap-1.5">
                        <FieldLabel>{t(`audit.facts.labels.${def.id}`)}</FieldLabel>
                        <FactInput
                            def={def}
                            facts={facts}
                            onChange={(value) => {
                                confirm.reset();
                                setFacts((own) => ({ ...own, [def.id]: value }));
                            }}
                        />
                        {proposal && (
                            <p className="line-clamp-2 text-help text-muted">
                                {proposal.quote
                                    ? t("audit.facts.readIn", { quote: proposal.quote })
                                    : t("audit.facts.inferred")}
                            </p>
                        )}
                    </Field>
                );
            })}
            <FormError error={confirm.error} />
            <Button type="submit" variant="primary" disabled={confirm.isPending || audit.locked}>
                {t("audit.facts.confirm")}
            </Button>
        </form>
    );
}
