import { getBuiltinModel } from "@earendil-works/pi-ai/providers/all";

export const DEFAULT_AGENT_MODEL = "deepseek/deepseek-v4.1-flash-1214";

/**
 * pi-ai's catalog snapshot predates 1214, so the nearest entry of the same family supplies the
 * wiring (API, base URL, compat flags, reasoning format) and the id and OpenRouter's listed
 * figures go over the top. Collapse to one `getBuiltinModel` call once the catalog has it.
 */
const NEAREST = getBuiltinModel("openrouter", "deepseek/deepseek-v4.1-flash-1017");

/**
 * OpenRouter's default routing favours the cheapest provider, some of which are slow, and the fastest ones charge up to
 * ten times the usual price. Prices are per million tokens; 4-bit copies of the model are left out.
 */
const routing = (waiting: boolean) => ({
    sort: "throughput",
    max_price: waiting ? { prompt: 0.25, completion: 1 } : { prompt: 0.15, completion: 0.6 },
    quantizations: ["fp8", "fp16", "bf16", "fp32", "unknown"],
});

/** `waiting` when someone is looking at the screen until it answers: a faster provider may then cost more. */
export function agentModel(
    id = process.env.AGENT_MODEL || DEFAULT_AGENT_MODEL,
    { waiting = false }: { waiting?: boolean } = {},
) {
    return {
        ...NEAREST,
        id,
        name: id,
        contextWindow: 1_048_576,
        /** Per million tokens; only a fallback, OpenRouter bills the real figure. */
        cost: { input: 0.034, output: 0.55, cacheRead: 0, cacheWrite: 0 },
        // The ceiling would leave a dearer model without any provider.
        compat: {
            ...NEAREST.compat,
            openRouterRouting: id === DEFAULT_AGENT_MODEL ? routing(waiting) : { sort: "throughput" },
        },
        maxTokens: 16_000,
    };
}
