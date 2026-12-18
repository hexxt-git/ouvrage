import { useTranslation } from "react-i18next";
import { ToggleGroup, ToggleMark } from "@ouvrage/ui/toggle";
import type { InputProps } from "./input-props";

/** Duties down the side, who can hold them across the top. A row is one tab stop, the arrows move along it. */
export function MatrixInput({ input, value, onChange, labelledBy }: InputProps<"matrix">) {
    const { t } = useTranslation();
    const { rows, columns } = input;
    const template = {
        gridTemplateColumns: `minmax(0,1fr) repeat(${columns.length}, clamp(4rem,19%,6.5rem))`,
    };
    return (
        <div role="group" aria-labelledby={labelledBy} className="flex flex-col font-display">
            <div
                aria-hidden="true"
                style={template}
                className="grid items-end gap-x-1 pb-2 text-center text-[13px] leading-4.5 font-semibold text-ink-soft"
            >
                <span />
                {columns.map((column) => (
                    <span key={column} className="text-balance wrap-anywhere">
                        {column}
                    </span>
                ))}
            </div>
            {rows.map((row) => (
                <div
                    key={row}
                    style={template}
                    className="grid min-h-12 items-center gap-x-1 border-t border-table-line"
                >
                    <span className="text-[15px] leading-5 font-semibold text-ink">{row}</span>
                    <ToggleGroup
                        multiple
                        aria-label={row}
                        value={value[row] ?? []}
                        onValueChange={(held) => onChange({ ...value, [row]: held })}
                        className="col-span-full col-start-2 grid grid-cols-subgrid"
                    >
                        {columns.map((column) => (
                            <span key={column} className="flex justify-center">
                                <ToggleMark
                                    value={column}
                                    aria-label={t("interview.matrix.cell", { row, column })}
                                />
                            </span>
                        ))}
                    </ToggleGroup>
                </div>
            ))}
        </div>
    );
}
