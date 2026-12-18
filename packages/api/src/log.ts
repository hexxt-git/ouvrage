export type LogLevel = "debug" | "info" | "warn" | "error";
export type LogFields = Record<string, unknown>;

function serialize(value: unknown): unknown {
    if (value instanceof Error) return { name: value.name, message: value.message, stack: value.stack };
    return value;
}

/** One JSON line per entry. */
export function log(level: LogLevel, message: string, fields: LogFields = {}) {
    const entry = Object.fromEntries(Object.entries(fields).map(([key, value]) => [key, serialize(value)]));
    const line = JSON.stringify({ time: new Date().toISOString(), level, message, ...entry });
    (level === "error" || level === "warn" ? process.stderr : process.stdout).write(`${line}\n`);
}

export const logger = {
    debug: (message: string, fields?: LogFields) => log("debug", message, fields),
    info: (message: string, fields?: LogFields) => log("info", message, fields),
    warn: (message: string, fields?: LogFields) => log("warn", message, fields),
    error: (message: string, fields?: LogFields) => log("error", message, fields),
};
