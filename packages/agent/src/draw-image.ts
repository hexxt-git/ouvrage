import type { ImageExtension } from "@ouvrage/shared";
import { AgentNotConfiguredError, agentConfigured } from "./config.js";
import type { AgentUsage } from "./contract.js";

/** The cheapest that draws a process and its labels right, and changes an image it is given: a cent each. */
const IMAGE_MODEL = "meta/muse-image-2";
const TIMEOUT_MS = 90_000;

export const IMAGE_SHAPES = { wide: "3:2", square: "1:1", tall: "3:4" } as const;
export type ImageShape = keyof typeof IMAGE_SHAPES;

type StoredBytes = { bytes: Uint8Array; mime: string };
type DrawInput = {
    prompt: string;
    shape: ImageShape;
    extension: ImageExtension;
    /** The image to change. */
    from?: StoredBytes;
    signal?: AbortSignal;
    onUsage?: (usage: AgentUsage) => void;
};
/** One image from the model. Tests pass their own. */
export type Draw = (input: DrawInput) => Promise<Uint8Array>;

type Reply = {
    data?: { b64_json?: string }[];
    usage?: { prompt_tokens?: number; completion_tokens?: number; cost?: number };
    error?: { message?: string };
};

const SIGNATURES = { png: [0x89, 0x50, 0x4e, 0x47], jpg: [0xff, 0xd8, 0xff] } as const;

export const drawImage: Draw = async ({ prompt, shape, extension, from, signal, onUsage }) => {
    if (!agentConfigured()) throw new AgentNotConfiguredError();
    const timeout = AbortSignal.timeout(TIMEOUT_MS);
    const response = await fetch("https://openrouter.ai/api/v1/images", {
        method: "POST",
        headers: {
            Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
            "Content-Type": "application/json",
        },
        body: JSON.stringify({
            model: IMAGE_MODEL,
            prompt,
            aspect_ratio: IMAGE_SHAPES[shape],
            output_format: extension === "jpg" ? "jpeg" : "png",
            ...(from && {
                input_references: [
                    {
                        type: "image_url",
                        image_url: {
                            url: `data:${from.mime};base64,${Buffer.from(from.bytes).toString("base64")}`,
                        },
                    },
                ],
            }),
        }),
        signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    });
    const reply = (await response.json().catch(() => ({}))) as Reply;
    if (reply.usage)
        onUsage?.({
            model: IMAGE_MODEL,
            inputTokens: reply.usage.prompt_tokens ?? 0,
            outputTokens: reply.usage.completion_tokens ?? 0,
            costUsd: reply.usage.cost ?? 0,
        });
    const encoded = reply.data?.[0]?.b64_json;
    if (!response.ok || !encoded)
        throw new Error(
            `no image came back (${response.status}): ${reply.error?.message ?? "no reason given"}`,
        );
    const bytes = new Uint8Array(Buffer.from(encoded, "base64"));
    // The name an image is stored under says what it is.
    if (!SIGNATURES[extension].every((byte, at) => bytes[at] === byte))
        throw new Error(`the image isn't a ${extension}`);
    return bytes;
};
