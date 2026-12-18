import { lookup as lookUp } from "node:dns";
import { request as http, type IncomingMessage } from "node:http";
import { request as https } from "node:https";
import { BlockList, isIP, type LookupFunction } from "node:net";
import { createBrotliDecompress, createGunzip, createInflate } from "node:zlib";
import { NodeType, parse, type HTMLElement, type Node } from "node-html-parser";
import type { SitePage } from "@ouvrage/agent";

export type Website = {
    /** A page as text, with the links to the rest of its site. Null when it can't be opened or isn't a page. */
    open(url: string): Promise<(SitePage & { icons: string[] }) | null>;
    /** The first of these that is an image, as a data URL. */
    icon(urls: string[]): Promise<string | null>;
};

const PAGE_BYTES = 3_000_000;
const ICON_BYTES = 100_000;
const REDIRECTS = 5;
const TIMEOUT_MS = 10_000;

const PRIVATE = new BlockList();
for (const [address, prefix] of [
    ["0.0.0.0", 8],
    ["10.0.0.0", 8],
    ["100.64.0.0", 10],
    ["127.0.0.0", 8],
    ["169.254.0.0", 16],
    ["172.16.0.0", 12],
    ["192.0.0.0", 24],
    ["192.0.2.0", 24],
    ["192.88.99.0", 24],
    ["192.168.0.0", 16],
    ["198.18.0.0", 15],
    ["198.51.100.0", 24],
    ["203.0.113.0", 24],
    ["224.0.0.0", 3],
] as const)
    PRIVATE.addSubnet(address, prefix, "ipv4");

/** Only global unicast IPv6 is public, less the ranges that carry an IPv4 address or are for documentation. */
const PUBLIC6 = new BlockList();
PUBLIC6.addSubnet("2000::", 3, "ipv6");
const PRIVATE6 = new BlockList();
for (const [address, prefix] of [
    ["2001::", 23],
    ["2001:db8::", 32],
    ["2002::", 16],
    ["3fff::", 20],
] as const)
    PRIVATE6.addSubnet(address, prefix, "ipv6");

export const isPublicAddress = (address: string) =>
    isIP(address) === 4
        ? !PRIVATE.check(address, "ipv4")
        : isIP(address) === 6 && PUBLIC6.check(address, "ipv6") && !PRIVATE6.check(address, "ipv6");

/**
 * Resolves names for the connection itself, so that a name can't be checked as public and then connected to as
 * something else: people choose the address, and the server's own network must stay out of their reach.
 */
const publicLookup: LookupFunction = (hostname, options, callback) => {
    lookUp(hostname, { ...options, all: true }, (error, found) => {
        const usable = error ? [] : found.filter(({ address }) => isPublicAddress(address));
        const [first] = usable;
        if (!first) return callback(error ?? new Error(`${hostname} has no public address`), "", 0);
        if (options.all) callback(null, usable);
        else callback(null, first.address, first.family);
    });
};

const bareHost = (url: URL) => url.hostname.replace(/^\[|\]$/g, "");

function reachable(url: URL) {
    if (url.protocol !== "https:" && url.protocol !== "http:") return false;
    if (url.port || url.username || url.password) return false;
    // A literal address never goes through `publicLookup`.
    return !isIP(bareHost(url)) || isPublicAddress(bareHost(url));
}

type Got = { url: URL; type: string; bytes: Buffer };

const DECODERS: Record<string, () => NodeJS.ReadWriteStream> = {
    gzip: createGunzip,
    br: createBrotliDecompress,
    deflate: createInflate,
};

async function bodyOf(response: IncomingMessage, max: number): Promise<Buffer> {
    const decoder = DECODERS[response.headers["content-encoding"] ?? ""]?.();
    if (decoder) response.on("error", (error) => decoder.emit("error", error));
    const chunks: Buffer[] = [];
    let size = 0;
    for await (const chunk of decoder ? response.pipe(decoder) : response) {
        size += (chunk as Buffer).length;
        if (size > max) throw new Error("too large");
        chunks.push(chunk as Buffer);
    }
    return Buffer.concat(chunks);
}

async function get(address: string, { accept, max }: { accept: string; max: number }): Promise<Got | null> {
    const signal = AbortSignal.timeout(TIMEOUT_MS);
    let url = new URL(address);
    for (let hop = 0; hop <= REDIRECTS; hop++) {
        if (!reachable(url)) return null;
        const response = await new Promise<IncomingMessage>((resolve, reject) => {
            const ask = url.protocol === "https:" ? https : http;
            ask(
                url,
                {
                    lookup: publicLookup,
                    signal,
                    agent: false,
                    headers: {
                        accept,
                        "accept-encoding": "gzip, br",
                        "accept-language": "fr,en;q=0.8,ar;q=0.6",
                        "user-agent": "Mozilla/5.0 (compatible; Ouvrage/1.0)",
                    },
                },
                resolve,
            )
                .on("error", reject)
                .end();
        });
        const { statusCode = 0, headers } = response;
        if (statusCode >= 300 && statusCode < 400 && headers.location) {
            response.destroy();
            url = new URL(headers.location, url);
            continue;
        }
        if (statusCode !== 200) {
            response.destroy();
            return null;
        }
        return { url, type: headers["content-type"] ?? "", bytes: await bodyOf(response, max) };
    }
    return null;
}

function decode({ bytes, type }: Got): string {
    const declared =
        /charset=["']?([\w-]+)/i.exec(type)?.[1] ??
        /<meta[^>]+charset=["']?([\w-]+)/i.exec(bytes.subarray(0, 4096).toString("latin1"))?.[1];
    try {
        return new TextDecoder(declared ?? "utf-8").decode(bytes);
    } catch {
        return new TextDecoder().decode(bytes);
    }
}

const SKIPPED = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE", "SVG", "IFRAME", "FORM", "HEAD"]);
const BLOCKS =
    /^(P|DIV|SECTION|ARTICLE|MAIN|HEADER|FOOTER|NAV|ASIDE|UL|OL|LI|TABLE|TR|H[1-6]|BR|HR|DL|DT|DD|BLOCKQUOTE|ADDRESS|FIGCAPTION)$/;

function textOf(node: Node): string {
    if (node.nodeType === NodeType.TEXT_NODE) return node.text.replace(/\s+/g, " ");
    if (node.nodeType !== NodeType.ELEMENT_NODE) return "";
    const { tagName } = node as HTMLElement;
    if (SKIPPED.has(tagName)) return "";
    const inside = node.childNodes.map(textOf).join("");
    if (!tagName || !BLOCKS.test(tagName)) return /^T[DH]$/.test(tagName ?? "") ? `${inside} | ` : inside;
    const heading = /^H([1-6])$/.exec(tagName);
    if (heading) return `\n\n${"#".repeat(Number(heading[1]))} ${inside.trim()}\n\n`;
    return tagName === "LI" ? `\n- ${inside.trim()}` : `\n${inside}\n`;
}

const tidy = (text: string) =>
    text
        .replace(/[ \t]+/g, " ")
        .replace(/ ?\n ?/g, "\n")
        .replace(/^(- |#+ )?$/gm, "")
        .replace(/\n{3,}/g, "\n\n")
        .trim();

const withoutWww = (hostname: string) => hostname.replace(/^www\./, "");

const NOT_PAGES = /\.(pdf|jpe?g|png|gif|webp|svg|zip|docx?|xlsx?|pptx?|mp4|xml|css|js)$/i;

/** What a page says, without its machinery. Exported for the tests. */
export function pageOf(html: string, url: string) {
    const document = parse(html);
    const meta = (name: string) =>
        document
            .querySelectorAll("meta")
            .find((tag) => (tag.getAttribute("property") ?? tag.getAttribute("name"))?.toLowerCase() === name)
            ?.getAttribute("content")
            ?.trim() ?? "";
    const base = new URL(url);
    const resolve = (href: string | undefined) => {
        try {
            return href ? new URL(href, base) : null;
        } catch {
            return null;
        }
    };
    const links = new Map<string, string>();
    for (const tag of document.querySelectorAll("a[href]")) {
        const to = resolve(tag.getAttribute("href"));
        if (!to || withoutWww(to.hostname) !== withoutWww(base.hostname) || NOT_PAGES.test(to.pathname))
            continue;
        to.hash = "";
        const label = tag.text.replace(/\s+/g, " ").trim().slice(0, 80);
        if (label && to.href !== base.href && !links.has(to.href)) links.set(to.href, label);
    }
    const icons = document
        .querySelectorAll("link[rel]")
        .filter((tag) => /(^|\s)(icon|apple-touch-icon)(\s|$)/i.test(tag.getAttribute("rel") ?? ""))
        .flatMap((tag) => resolve(tag.getAttribute("href"))?.href ?? []);
    return {
        url: base.href,
        title: (document.querySelector("title")?.text ?? meta("og:title")).replace(/\s+/g, " ").trim(),
        siteName: meta("og:site_name") || meta("application-name"),
        description: meta("description") || meta("og:description"),
        text: tidy(textOf(document.querySelector("body") ?? document)),
        links: [...links].map(([href, label]) => ({ url: href, label })),
        icons: [...icons, new URL("/favicon.ico", base).href],
    };
}

const startsWith = (bytes: Buffer, ...start: number[]) => start.every((byte, at) => bytes[at] === byte);

/** By what is in it: servers often send an error page, or the wrong type, for an icon. */
function imageType(bytes: Buffer): string | null {
    if (startsWith(bytes, 0x89, 0x50, 0x4e, 0x47)) return "image/png";
    if (startsWith(bytes, 0, 0, 1, 0)) return "image/x-icon";
    if (startsWith(bytes, 0xff, 0xd8, 0xff)) return "image/jpeg";
    if (startsWith(bytes, 0x47, 0x49, 0x46, 0x38)) return "image/gif";
    if (bytes.subarray(8, 12).toString("latin1") === "WEBP") return "image/webp";
    return /^\s*(<\?xml[^>]*>\s*)?(<!--[\s\S]*?-->\s*)*<svg[\s>]/i.test(bytes.subarray(0, 2000).toString())
        ? "image/svg+xml"
        : null;
}

export const website: Website = {
    async open(address) {
        const read = (url: string) =>
            get(url, { accept: "text/html,application/xhtml+xml", max: PAGE_BYTES }).catch(() => null);
        const got =
            (await read(address)) ??
            (address.startsWith("https:") ? await read(address.replace("https:", "http:")) : null);
        if (!got || !/html/i.test(got.type)) return null;
        return pageOf(decode(got), got.url.href);
    },
    async icon(urls) {
        for (const url of urls.slice(0, 4)) {
            const got = await get(url, { accept: "image/*", max: ICON_BYTES }).catch(() => null);
            const type = got && imageType(got.bytes);
            if (type) return `data:${type};base64,${got.bytes.toString("base64")}`;
        }
        return null;
    },
};
