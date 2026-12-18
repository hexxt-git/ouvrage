import { env } from "../env.js";
import { logger } from "../logger.js";

const PLUNK_SEND_URL = "https://next-api.useplunk.com/v1/send";

/** Reserved addresses, like the seeded people's: a message would only bounce. */
const UNDELIVERABLE = /@(.+\.)?(example\.(com|net|org)|example|test|invalid)$/i;

export type OutgoingEmail = { to: string; subject: string; html: string };

export type Email = {
    send(message: OutgoingEmail): Promise<void>;
};

/**
 * Plunk's transactional API. Without PLUNK_API_KEY (only allowed outside production) the message is
 * written to the log instead, so local sign-ups work offline.
 */
export const email: Email = {
    async send(message) {
        const apiKey = env.PLUNK_API_KEY;
        if (!apiKey) {
            logger.info("email: not sent, PLUNK_API_KEY is unset", {
                to: message.to,
                subject: message.subject,
                text: message.html
                    .replace(/<[^>]+>/g, " ")
                    .replace(/\s+/g, " ")
                    .trim(),
            });
            return;
        }
        if (UNDELIVERABLE.test(message.to)) {
            logger.info("email: not sent, reserved address", { to: message.to, subject: message.subject });
            return;
        }
        const response = await fetch(PLUNK_SEND_URL, {
            method: "POST",
            headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
            body: JSON.stringify({
                to: message.to,
                subject: message.subject,
                body: message.html,
                from: { name: env.EMAIL_FROM_NAME, email: env.EMAIL_FROM },
                subscribed: false,
            }),
            signal: AbortSignal.timeout(10_000),
        });
        if (!response.ok) {
            const detail = await response.text().catch(() => "");
            throw new Error(`plunk: ${response.status} ${detail.slice(0, 500)}`);
        }
    },
};
