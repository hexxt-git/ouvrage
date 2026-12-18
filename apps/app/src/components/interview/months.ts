/** Months as text, like 2027-03, and as a count that can be added to. */

export const toCount = (month: string) => {
    const [year, number] = month.split("-").map(Number);
    return year! * 12 + number! - 1;
};

export const toMonth = (count: number) =>
    `${Math.floor(count / 12)}-${String((count % 12) + 1).padStart(2, "0")}`;

const dateOf = (count: number) => new Date(Date.UTC(Math.floor(count / 12), count % 12));

export const monthName = (month: string, locale: string, style: "short" | "long" = "short") =>
    new Intl.DateTimeFormat(locale, { month: style, year: "numeric", timeZone: "UTC" }).format(
        dateOf(toCount(month)),
    );

const plain = (text: string) =>
    text
        .normalize("NFD")
        .replace(/[\u0300-\u036f.]/g, "")
        .toLowerCase()
        .trim();

/** Reads "3/2027", "2027-03", "Mar 2027" or "mars 2027"; undefined until the year has four digits. */
export function readMonth(text: string, locale: string): string | undefined {
    const typed = plain(text);
    const year = /\b(\d{4})\b/.exec(typed)?.[1];
    if (!year) return;
    const rest = typed.replace(year, "").replace(/[\s/-]+/g, "");
    if (/^\d{1,2}$/.test(rest)) {
        const number = Number(rest);
        return number >= 1 && number <= 12 ? `${year}-${String(number).padStart(2, "0")}` : undefined;
    }
    if (rest.length < 3) return;
    const names = Array.from({ length: 12 }, (_, month) =>
        plain(
            new Intl.DateTimeFormat(locale, { month: "long", timeZone: "UTC" }).format(
                new Date(Date.UTC(2027, month)),
            ),
        ),
    );
    const found = names.filter((name) => name.startsWith(rest));
    return found.length === 1
        ? `${year}-${String(names.indexOf(found[0]!) + 1).padStart(2, "0")}`
        : undefined;
}

/** Puts one milestone at a month and pushes the others out of its way, so they stay in order. */
export const place = (months: string[], index: number, month: string) =>
    months.map((other, at) => {
        if (at === index) return month;
        return at < index === other > month ? month : other;
    });
