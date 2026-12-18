import { InMemoryCredentialStore } from "@earendil-works/pi-ai";
import {
    createAgentSession,
    createExtensionRuntime,
    ModelRuntime,
    type ResourceLoader,
    SessionManager,
    SettingsManager,
    type ToolDefinition,
} from "@earendil-works/pi-coding-agent";
import type { RunOptions } from "./contract.js";
import { AgentNotConfiguredError, agentConfigured } from "./config.js";
import { agentModel } from "./model.js";

const resources = (systemPrompt: string): ResourceLoader => ({
    getExtensions: () => ({ extensions: [], errors: [], runtime: createExtensionRuntime() }),
    getSkills: () => ({ skills: [], diagnostics: [] }),
    getPrompts: () => ({ prompts: [], diagnostics: [] }),
    getThemes: () => ({ themes: [], diagnostics: [] }),
    getAgentsFiles: () => ({ agentsFiles: [] }),
    getSystemPrompt: () => systemPrompt,
    getSystemPromptSource: () => undefined,
    getAppendSystemPrompt: () => [],
    getAppendSystemPromptSources: () => [],
    extendResources: () => {},
    reload: async () => {},
});

export class AgentTimeoutError extends Error {
    name = "AgentTimeoutError";
}

type SessionImage = { mime: string; bytes: Uint8Array };
export type AgentTool = ToolDefinition<any, any>;

export type RunInput = RunOptions & {
    systemPrompt: string;
    prompt: string;
    images?: SessionImage[];
    tools?: AgentTool[];
    /** Someone is looking at the screen until it answers: speed is worth a little more money. */
    waiting?: boolean;
    /** The model knows these three levels only. */
    thinking?: "off" | "low" | "high";
    /** The most one reply may hold, thinking included. */
    maxTokens?: number;
    timeoutMs: number;
    /** Calls to the model before the run is given up. */
    maxCalls?: number;
    /** Each reply starts with this: text from before belongs to an earlier one, or to one that failed. */
    onReply?: () => void;
    onText?: (delta: string) => void;
    /** Asked once the model stops; what it returns is said to it next. `cut` when its reply hit `maxTokens`. */
    followUp?: (cut: boolean) => string | null;
};

/** One run of the model. Tests pass their own. */
export type Run = (input: RunInput) => Promise<void>;

/** One prompt to the model with only these tools. It reaches the model and nothing else; nothing is kept. */
export const runSession: Run = async ({
    systemPrompt,
    prompt,
    images = [],
    tools = [],
    waiting,
    thinking = "low",
    maxTokens,
    timeoutMs,
    maxCalls = 12,
    onReply,
    onText,
    followUp,
    signal,
    onUsage,
}) => {
    if (!agentConfigured()) throw new AgentNotConfiguredError();
    signal?.throwIfAborted();
    const timeout = AbortSignal.timeout(timeoutMs);
    const stop = signal ? AbortSignal.any([signal, timeout]) : timeout;
    const settle = () => {
        signal?.throwIfAborted();
        if (timeout.aborted) throw new AgentTimeoutError(`no answer within ${timeoutMs / 1000} s`);
    };

    const modelRuntime = await ModelRuntime.create({
        credentials: new InMemoryCredentialStore(),
        modelsPath: null,
        refreshOnCreate: false,
    });
    await modelRuntime.setRuntimeApiKey("openrouter", process.env.OPENROUTER_API_KEY!);

    const model = agentModel(undefined, { waiting });
    const { session } = await createAgentSession({
        // The working directory is written into the prompt.
        cwd: "/",
        model: maxTokens ? { ...model, maxTokens } : model,
        thinkingLevel: thinking,
        modelRuntime,
        resourceLoader: resources(systemPrompt),
        settingsManager: SettingsManager.inMemory({ compaction: { enabled: false } }),
        sessionManager: SessionManager.inMemory("/"),
        noTools: "builtin",
        customTools: tools,
    });

    let calls = 0;
    let exhausted = false;
    const unsubscribe = session.subscribe((event) => {
        if (event.type === "message_start" && event.message.role === "assistant") {
            onReply?.();
            if (++calls > maxCalls) {
                exhausted = true;
                void session.abort();
            }
        }
        if (event.type === "message_update" && event.assistantMessageEvent.type === "text_delta")
            onText?.(event.assistantMessageEvent.delta);
        if (event.type === "message_end" && event.message.role === "assistant") {
            const { usage, model } = event.message;
            onUsage?.({
                model,
                inputTokens: usage.input + usage.cacheRead + usage.cacheWrite,
                outputTokens: usage.output,
                costUsd: usage.cost.total,
            });
        }
    });
    const abort = () => void session.abort();
    stop.addEventListener("abort", abort, { once: true });

    try {
        let next: string | null = prompt;
        let sent = images;
        while (next !== null) {
            settle();
            await session.prompt(next, {
                images: sent.map(({ mime, bytes }) => ({
                    type: "image",
                    mimeType: mime,
                    data: Buffer.from(bytes).toString("base64"),
                })),
            });
            settle();
            if (exhausted) throw new Error(`the model was still going after ${maxCalls} calls`);
            const last = session.messages.findLast(({ role }) => role === "assistant");
            if (last?.role === "assistant" && (last.stopReason === "error" || last.stopReason === "aborted"))
                throw new Error(last.errorMessage ?? "the model call failed");
            next = followUp?.(last?.role === "assistant" && last.stopReason === "length") ?? null;
            sent = [];
        }
    } finally {
        stop.removeEventListener("abort", abort);
        unsubscribe();
        session.dispose();
    }
};
