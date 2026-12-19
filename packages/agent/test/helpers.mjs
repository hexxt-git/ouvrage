import { createAgent } from "../dist/index.js";

/** Another document of the workspace, as the library lists it. */
export const PORT = {
    id: "d2",
    title: "Quai du port",
    kind: "cdc",
    status: "draft",
    project: { id: "p2", name: "Port" },
    href: "document:p2/d2",
    here: true,
};
const PORT_TEXT =
    "# Quai du port\n\n## 1. Délais\n\nLes camions arrivent sous 6 mois.\n\n## 2. Garage\n\nLe garage a 12 places.";

const ENTRY = "knowledge:ouvrage/procurement%2Fguarantees";

export const passage = {
    href: ENTRY,
    title: "Cautions",
    origin: "ouvrage",
    section: "Montants",
    text: "La caution de bonne exécution est de 5 à 10 %.",
};

export const background = (more = {}) => ({
    locale: "fr",
    company: { name: "Société Exemple", industries: ["transport"], rules: ["Number every article."] },
    project: {
        name: "Parc",
        client: "",
        brief: "Le parc compte 85 camions.",
        people: [{ name: "Lina Exemple", email: "lina@example.com" }],
    },
    library: {
        search: async () => [passage],
        documents: async () => [PORT],
        read: async (href) =>
            href === ENTRY
                ? { href, title: "Cautions", markdown: "Le texte entier." }
                : href === PORT.href
                  ? { href, title: PORT.title, markdown: PORT_TEXT }
                  : null,
    },
    ...more,
});

/** Images as the API keeps them. */
export const shelf = (images = {}) => ({
    async keep(bytes, extension) {
        const address = `/api/images/org/${String(Object.keys(images).length).padStart(36, "0")}.${extension}`;
        images[address] = { bytes, mime: extension === "jpg" ? "image/jpeg" : "image/png" };
        return address;
    },
    open: async (address) => images[address] ?? null,
});

export const step = (id, text, input = { type: "text" }, more = {}) => ({
    question: { id, prompt: `Question ${id} ?`, input },
    status: "answered",
    answer: { text, value: text },
    source: null,
    ...more,
});

export const interview = (more = {}) => ({
    ...background(),
    asked: [step("need", "Il nous faut 60 camions.")],
    title: null,
    kind: null,
    needs: [],
    files: [],
    ...more,
});

/**
 * The agent over a model that plays `turns`, one for each call: a text, or `{ tool, given }`. Like the real one, it
 * hears what a tool refuses, stops when a tool ends the turn, and takes what it is told next.
 */
export function playing(...turns) {
    const heard = { prompts: [], refusals: [], answers: [], runs: [], drawn: [], searched: [] };
    const draw = async (input) => {
        heard.drawn.push(input);
        input.onUsage?.({ model: "drawer", inputTokens: 0, outputTokens: 1, costUsd: 0.01 });
        if (input.prompt.includes("impossible")) throw new Error("no image came back");
        return new Uint8Array([1, 2, 3]);
    };
    const run = async (input) => {
        heard.runs.push(input);
        let prompt = input.prompt;
        while (prompt) {
            heard.prompts.push(prompt);
            for (let over = false; !over;) {
                const turn = turns.shift();
                if (turn === undefined) throw new Error("the model was called once too often");
                input.onReply?.();
                if (turn.fails) {
                    for (const piece of turn.fails.match(/[\s\S]{1,7}/g)) input.onText?.(piece);
                    throw new Error("the provider went away");
                }
                if (typeof turn === "string") {
                    for (const piece of turn.match(/[\s\S]{1,7}/g) ?? []) input.onText?.(piece);
                    over = true;
                    continue;
                }
                const tool = input.tools.find(({ name }) => name === turn.tool);
                try {
                    const given = tool.prepareArguments?.(turn.given) ?? turn.given;
                    const made = await tool.execute("call", given, undefined, undefined, undefined);
                    heard.answers.push(made.content[0].text);
                    over = Boolean(made.terminate);
                } catch (error) {
                    heard.refusals.push(error.message);
                }
            }
            prompt = input.followUp?.(false) ?? null;
        }
    };
    const web = async ({ query }) => {
        heard.searched.push(query);
        return {
            answer: "Le seuil est de 12 millions.",
            pages: [
                { url: "https://example.com/seuils", title: "Seuils", text: "Le seuil est de 12 millions." },
            ],
        };
    };
    return { agent: createAgent(run, draw, web), heard };
}
