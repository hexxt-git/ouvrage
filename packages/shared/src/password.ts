import { z } from "zod";
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from "./config.js";

const RULES = {
    length: new RegExp(`^.{${PASSWORD_MIN_LENGTH},}$`, "su"),
    uppercase: /\p{Lu}/u,
    digit: /\p{Nd}/u,
    symbol: /[^\p{L}\p{N}\s]/u,
} as const;

export type PasswordRule = keyof typeof RULES;

/** The rules a new password breaks, in the order to show them. Passwords already in use are not checked. */
export const passwordProblems = (password: string) =>
    (Object.keys(RULES) as PasswordRule[]).filter((rule) => !RULES[rule].test(password));

export const newPasswordSchema = z
    .string()
    .max(PASSWORD_MAX_LENGTH)
    .refine((password) => !passwordProblems(password).length, "password too weak");

/** The same rules as an input's `pattern`, so the browser and agents refuse a weak password too. */
export const NEW_PASSWORD_PATTERN = `(?=.*\\p{Lu})(?=.*\\p{Nd})(?=.*[^\\p{L}\\p{N}\\s]).{${PASSWORD_MIN_LENGTH},${PASSWORD_MAX_LENGTH}}`;
