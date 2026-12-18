/** Order matters: most browsers also claim to be Chrome, and all of those claim to be Safari. */
const BROWSERS: [RegExp, string][] = [
    [/\bEdg(e|A|iOS)?\//, "Edge"],
    [/\b(OPR|OPT|OPiOS)\//, "Opera"],
    [/\bSamsungBrowser\//, "Samsung Internet"],
    [/\b(Firefox|FxiOS)\//, "Firefox"],
    [/\b(Chrome|CriOS)\//, "Chrome"],
    [/\bVersion\/.*\bSafari\//, "Safari"],
];

/** Android also says Linux. Safari on an iPad says it is a Mac, and nothing here can tell. */
const DEVICES: [RegExp, string][] = [
    [/\biPhone\b/, "iPhone"],
    [/\biPad\b/, "iPad"],
    [/\bAndroid\b/, "Android"],
    [/\bWindows\b/, "Windows"],
    [/\bMacintosh\b/, "Mac"],
    [/\bCrOS\b/, "Chromebook"],
    [/\bLinux\b/, "Linux"],
];

/** "Chrome · Mac", only the part that is recognised, or null when neither is. */
export function describeUserAgent(userAgent: string | null | undefined): string | null {
    if (!userAgent) return null;
    const nameIn = (list: [RegExp, string][]) => list.find(([pattern]) => pattern.test(userAgent))?.[1];
    return [nameIn(BROWSERS), nameIn(DEVICES)].filter(Boolean).join(" · ") || null;
}
