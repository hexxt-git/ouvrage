const UNITS = [
    ["day", 86_400_000],
    ["hour", 3_600_000],
    ["minute", 60_000],
] as const;

/** "2 hr. ago", in the given language. */
export function timeAgo(date: Date, locale: string | undefined) {
    const format = new Intl.RelativeTimeFormat(locale, { numeric: "auto", style: "short" });
    const elapsed = date.getTime() - Date.now();
    for (const [unit, length] of UNITS)
        if (-elapsed >= length) return format.format(Math.ceil(elapsed / length), unit);
    return format.format(0, "second");
}
