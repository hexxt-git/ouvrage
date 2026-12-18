import { getBuiltinModel } from "@earendil-works/pi-ai/providers/all";

export const DEFAULT_AGENT_MODEL = "deepseek/deepseek-v4.1-flash-1214";

/**
 * pi-ai's catalog snapshot predates 1214, so the nearest entry of the same family supplies the
 * wiring (API, base URL, compat flags, reasoning format) and the id and OpenRouter's listed
 * figures go over the top. Collapse to one `getBuiltinModel` call once the catalog has it.
 */
const NEAREST = getBuiltinModel("openrouter", "deepseek/deepseek-v4.1-flash-1017");

export function agentModel(id = process.env.AGENT_MODEL || DEFAULT_AGENT_MODEL) {
    return {
        ...NEAREST,
        id,
        name: id,
        contextWindow: 1_048_576,
        /** Per million tokens; only a fallback, OpenRouter bills the real figure. */
        cost: { input: 0.034, output: 0.46, cacheRead: 0, cacheWrite: 0 },
        /** OpenRouter's default routing favours the cheapest provider, some of which are slow. */
        compat: { ...NEAREST.compat, openRouterRouting: { sort: "throughput" as const } },
        maxTokens: 16_000,
    };
}
