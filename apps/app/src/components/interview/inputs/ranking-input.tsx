import { useTranslation } from "react-i18next";
import { Ranking } from "@ouvrage/ui/ranking";
import type { InputProps } from "./input-props";

export function RankingInput({
    value,
    onChange,
    label,
}: Pick<InputProps<"ranking">, "value" | "onChange"> & { label: string }) {
    const { t } = useTranslation();
    return (
        <Ranking
            aria-label={label}
            value={value}
            onValueChange={(next) => onChange(next)}
            labels={(name) => ({
                grip: t("interview.ranking.grip", { name }),
                up: t("interview.ranking.up", { name }),
                down: t("interview.ranking.down", { name }),
            })}
            message={({ type, label: name, position, total }) =>
                t(`interview.ranking.said.${type}`, { name, position, total })
            }
        />
    );
}
