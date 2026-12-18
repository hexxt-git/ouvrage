import { InMemoryCredentialStore } from "@earendil-works/pi-ai";
import {
    createAgentSession,
    createExtensionRuntime,
    ModelRuntime,
    type ResourceLoader,
    SessionManager,
    SettingsManager,
} from "@earendil-works/pi-coding-agent";
import type { DocumentKind } from "@ouvrage/shared";
import { AgentNotConfiguredError, agentConfigured } from "./config.js";
import { agentModel } from "./model.js";
import { saveSectionTool, type DraftSection } from "./tools/save-section.js";

const KIND_NAMES: Record<DocumentKind, string> = {
    cdc: "cahier des charges",
    tdr: "terms of reference (termes de référence)",
    prd: "product requirements document (PRD)",
    brd: "business requirements document (BRD)",
    srs: "software requirements specification (SRS)",
    frd: "functional requirements document (FRD)",
    other: "requirements document",
};

const SYSTEM_PROMPT = `You draft requirement documents for enterprise teams.

Write the document section by section and save each one with save_section as soon as it is written. Use the sections a reader of this kind of document expects, in their usual order. Be specific and plain: no marketing language, and never invent facts the brief does not give; where a fact is missing, write it as an open question in the section.

When every section is saved, stop and reply with one line saying how many sections you saved.`;

export type DraftInput = {
    kind: DocumentKind;
    title: string;
    brief: string;
    /** Written in this language. */
    locale: "en" | "fr";
};

export type DraftEvent = { type: "text"; delta: string } | { type: "section"; section: DraftSection };

export function kickoff({ kind, title, brief, locale }: DraftInput): string {
    return [
        `Draft a ${KIND_NAMES[kind]} titled "${title}".`,
        `Write it in ${locale === "fr" ? "French" : "English"}.`,
        "",
        "Brief:",
        brief.trim() || "(none given)",
    ].join("\n");
}

const resourceLoader: ResourceLoader = {
    getExtensions: () => ({ extensions: [], errors: [], runtime: createExtensionRuntime() }),
    getSkills: () => ({ skills: [], diagnostics: [] }),
    getPrompts: () => ({ prompts: [], diagnostics: [] }),
    getThemes: () => ({ themes: [], diagnostics: [] }),
    getAgentsFiles: () => ({ agentsFiles: [] }),
    getSystemPrompt: () => SYSTEM_PROMPT,
    getSystemPromptSource: () => undefined,
    getAppendSystemPrompt: () => [],
    getAppendSystemPromptSources: () => [],
    extendResources: () => {},
    reload: async () => {},
};

/**
 * Drafts a document and returns its sections. Reaches the model and nothing else: no database, no
 * storage. Whether the draft is kept is the caller's decision.
 */
export async function draftDocument(
    input: DraftInput,
    { onEvent, signal }: { onEvent?: (event: DraftEvent) => void; signal?: AbortSignal } = {},
): Promise<DraftSection[]> {
    if (!agentConfigured()) throw new AgentNotConfiguredError();

    const modelRuntime = await ModelRuntime.create({
        credentials: new InMemoryCredentialStore(),
        modelsPath: null,
        refreshOnCreate: false,
    });
    await modelRuntime.setRuntimeApiKey("openrouter", process.env.OPENROUTER_API_KEY!);

    const draft: DraftSection[] = [];
    const { session } = await createAgentSession({
        model: agentModel(),
        thinkingLevel: "low",
        modelRuntime,
        resourceLoader,
        settingsManager: SettingsManager.inMemory({ compaction: { enabled: false } }),
        sessionManager: SessionManager.inMemory(),
        noTools: "builtin",
        customTools: [saveSectionTool(draft, (section) => onEvent?.({ type: "section", section }))],
    });

    const unsubscribe = session.subscribe((event) => {
        if (event.type === "message_update" && event.assistantMessageEvent.type === "text_delta") {
            onEvent?.({ type: "text", delta: event.assistantMessageEvent.delta });
        }
    });
    const abort = () => void session.abort();
    signal?.addEventListener("abort", abort, { once: true });

    try {
        await session.prompt(kickoff(input));
        const last = session.messages.at(-1);
        if (last?.role === "assistant" && last.stopReason === "error") {
            throw new Error(last.errorMessage ?? "the model call failed");
        }
    } finally {
        signal?.removeEventListener("abort", abort);
        unsubscribe();
        session.dispose();
    }
    return draft;
}
