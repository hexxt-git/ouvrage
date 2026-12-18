export function agentConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
    return Boolean(env.OPENROUTER_API_KEY);
}

export class AgentNotConfiguredError extends Error {
    name = "AgentNotConfiguredError";
    constructor() {
        super("OPENROUTER_API_KEY is not set");
    }
}
