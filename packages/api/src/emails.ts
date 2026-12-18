import { DEFAULT_LOCALE, LOCALES, type Locale, type MemberRole } from "@ouvrage/shared";
import type { OutgoingEmail } from "./providers/email.js";

export function localeFrom(value: string | null | undefined): Locale {
    const tag = value?.trim().slice(0, 2).toLowerCase();
    return (LOCALES as readonly string[]).includes(tag ?? "") ? (tag as Locale) : DEFAULT_LOCALE;
}

const escape = (text: string) => text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

/** Email clients ignore stylesheets: everything is inline, on one narrow column. */
function layout(locale: Locale, body: string) {
    const footer =
        locale === "fr"
            ? "Vous recevez cet e-mail parce que quelqu’un a utilisé cette adresse sur Ouvrage. Si ce n’était pas vous, ignorez-le."
            : "You received this email because this address was used on Ouvrage. If that wasn’t you, ignore it.";
    return `<!DOCTYPE html><html lang="${locale}"><body style="margin:0;padding:32px 16px;background:#c9d0da;font-family:Helvetica,Arial,sans-serif;color:#150f1d">
<div style="max-width:480px;margin:0 auto;background:#ffffff;border:1px solid #e8e8e8;border-radius:12px;padding:32px">
<p style="margin:0 0 24px;font-size:14px;font-weight:700;letter-spacing:0.2em;color:#42474c">OUVRAGE</p>
${body}
</div>
<p style="max-width:480px;margin:16px auto 0;font-size:12px;line-height:1.5;color:#4a5359">${footer}</p>
</body></html>`;
}

const paragraph = (text: string) => `<p style="margin:0 0 16px;font-size:16px;line-height:1.5">${text}</p>`;

const button = (href: string, label: string) =>
    `<p style="margin:24px 0"><a href="${escape(href)}" style="display:inline-block;background:#42474c;color:#ffffff;text-decoration:none;font-weight:600;padding:12px 20px;border-radius:8px">${escape(label)}</a></p>`;

const code = (value: string) =>
    `<p style="margin:24px 0;font-size:32px;font-weight:700;letter-spacing:0.3em;font-family:Menlo,Consolas,monospace">${escape(value)}</p>`;

export function invitationEmail(input: {
    locale: Locale;
    to: string;
    organizationName: string;
    inviterName: string;
    role: MemberRole;
    url: string;
    days: number;
}): OutgoingEmail {
    const organization = escape(input.organizationName);
    const inviter = escape(input.inviterName);
    // A subject must stay on one line.
    const [inviterLine, organizationLine] = [input.inviterName, input.organizationName].map((text) =>
        text.replace(/\s+/g, " ").trim(),
    );
    if (input.locale === "fr") {
        const role = input.role === "admin" ? "administrateur" : "membre";
        return {
            to: input.to,
            subject: `${inviterLine} vous invite à rejoindre ${organizationLine} sur Ouvrage`,
            html: layout(
                "fr",
                paragraph(
                    `<strong>${inviter}</strong> vous invite à rejoindre l’espace <strong>${organization}</strong> sur Ouvrage en tant que ${role}.`,
                ) +
                    paragraph(
                        "Ouvrage aide les équipes à rédiger et gérer leurs cahiers des charges, termes de référence, PRD et spécifications.",
                    ) +
                    button(input.url, "Rejoindre l’espace") +
                    paragraph("Pas encore de compte ? Vous choisirez un mot de passe en ouvrant ce lien.") +
                    paragraph(`Ce lien expire dans ${input.days} jours.`),
            ),
        };
    }
    return {
        to: input.to,
        subject: `${inviterLine} invited you to join ${organizationLine} on Ouvrage`,
        html: layout(
            "en",
            paragraph(
                `<strong>${inviter}</strong> invited you to join the <strong>${organization}</strong> workspace on Ouvrage as ${input.role === "admin" ? "an admin" : "a member"}.`,
            ) +
                paragraph(
                    "Ouvrage helps teams write and manage requirement documents: specifications, terms of reference, PRDs and more.",
                ) +
                button(input.url, "Join the workspace") +
                paragraph("No account yet? You’ll choose a password when you open the link.") +
                paragraph(`This link expires in ${input.days} days.`),
        ),
    };
}

export function codeEmail(input: {
    locale: Locale;
    to: string;
    otp: string;
    purpose: "verify" | "reset";
    minutes: number;
}): OutgoingEmail {
    if (input.locale === "fr") {
        const verify = input.purpose === "verify";
        return {
            to: input.to,
            subject: verify
                ? `Votre code de vérification Ouvrage : ${input.otp}`
                : `Réinitialiser votre mot de passe Ouvrage : ${input.otp}`,
            html: layout(
                "fr",
                paragraph(
                    verify
                        ? "Saisissez ce code pour confirmer votre adresse e-mail :"
                        : "Saisissez ce code pour choisir un nouveau mot de passe :",
                ) +
                    code(input.otp) +
                    paragraph(`Il expire dans ${input.minutes} minutes.`),
            ),
        };
    }
    const verify = input.purpose === "verify";
    return {
        to: input.to,
        subject: verify
            ? `Your Ouvrage verification code: ${input.otp}`
            : `Reset your Ouvrage password: ${input.otp}`,
        html: layout(
            "en",
            paragraph(
                verify
                    ? "Enter this code to confirm your email address:"
                    : "Enter this code to choose a new password:",
            ) +
                code(input.otp) +
                paragraph(`It expires in ${input.minutes} minutes.`),
        ),
    };
}
