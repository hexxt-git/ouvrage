import { z } from "zod";
import type { Industry } from "./organization.js";

export const WEBSITE_MAX = 300;

const WEBSITE = /^(?:https?:\/\/)?((?:[\p{L}\p{N}](?:[\p{L}\p{N}-]*[\p{L}\p{N}])?\.)+\p{L}{2,})(\/\S*)?$/iu;

/** The address someone means by what they typed (`sonelgaz.dz`); null when it isn't one. */
export function websiteOf(typed: string): string | null {
    const value = typed.trim();
    const [, host, path] = (value.length <= WEBSITE_MAX && WEBSITE.exec(value)) || [];
    if (!host) return null;
    return `${/^http:/i.test(value) ? "http" : "https"}://${host.toLowerCase()}${path ?? "/"}`;
}

export const websiteSchema = z
    .string()
    .refine((value) => websiteOf(value) === value, "not a website's address");

/** What a company's website says in a few words each, besides its name and industries. */
export const COMPANY_FACTS = ["offers", "customers", "based", "founded", "certifications"] as const;
export type CompanyFact = (typeof COMPANY_FACTS)[number];
export type CompanyFacts = Partial<Record<CompanyFact, string>>;
export const COMPANY_FACT_MAX = 160;

/** What can be said of a website as soon as its first page is open. */
export type SiteCard = { url: string; name: string; title: string; icon: string | null };

export type Research = {
    status: "reading" | "ready" | "failed";
    /** The titles of the pages opened so far. */
    pages: string[];
    /** Once it is ready. */
    company: { name: string; industries: Industry[]; facts: CompanyFacts; markdown: string } | null;
};
