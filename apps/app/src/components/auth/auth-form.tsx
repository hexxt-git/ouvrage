import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { PASSWORD_MIN_LENGTH } from "@ouvrage/shared";
import { Button } from "@ouvrage/ui/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "@ouvrage/ui/field";
import { Input, PasswordInput } from "@ouvrage/ui/input";
import { authClient } from "@/libs/auth-client";

type Mode = "sign-in" | "sign-up";

export function AuthForm({ onSignedIn }: { onSignedIn: () => Promise<void> | void }) {
    const { t } = useTranslation();
    const [mode, setMode] = useState<Mode>("sign-in");
    const [error, setError] = useState<string | null>(null);
    const [pending, setPending] = useState(false);

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const email = String(form.get("email") ?? "");
        const password = String(form.get("password") ?? "");
        setPending(true);
        setError(null);
        const result =
            mode === "sign-up"
                ? await authClient.signUp.email({ email, password, name: String(form.get("name") ?? "") })
                : await authClient.signIn.email({ email, password });
        setPending(false);
        if (result.error) return setError(result.error.message ?? result.error.statusText);
        await onSignedIn();
    }

    return (
        <form
            onSubmit={submit}
            className="flex w-full max-w-sm flex-col gap-4 rounded-card border border-line bg-surface p-6 shadow-sm"
        >
            <div className="flex flex-col gap-1">
                <p className="text-sm font-semibold text-brand">{t("app.name")}</p>
                <h1 className="text-xl font-semibold">
                    {mode === "sign-in" ? t("auth.signInTitle") : t("auth.signUpTitle")}
                </h1>
            </div>
            {mode === "sign-up" && (
                <Field name="name">
                    <FieldLabel>{t("auth.name")}</FieldLabel>
                    <Input autoComplete="name" required />
                    <FieldError />
                </Field>
            )}
            <Field name="email">
                <FieldLabel>{t("auth.email")}</FieldLabel>
                <Input type="email" autoComplete="email" required />
                <FieldError />
            </Field>
            <Field name="password">
                <FieldLabel>{t("auth.password")}</FieldLabel>
                <PasswordInput
                    required
                    pattern={`.{${PASSWORD_MIN_LENGTH},}`}
                    autoComplete={mode === "sign-up" ? "new-password" : "current-password"}
                    showLabel={t("auth.showPassword")}
                    hideLabel={t("auth.hidePassword")}
                />
                {mode === "sign-up" && (
                    <FieldDescription>
                        {t("auth.passwordHint", { count: PASSWORD_MIN_LENGTH })}
                    </FieldDescription>
                )}
                <FieldError />
            </Field>
            {error && (
                <p role="alert" className="text-sm text-danger">
                    {t("auth.failed", { message: error })}
                </p>
            )}
            <Button type="submit" disabled={pending}>
                {mode === "sign-in" ? t("auth.signIn") : t("auth.signUp")}
            </Button>
            <Button
                variant="ghost"
                onClick={() => {
                    setError(null);
                    setMode(mode === "sign-in" ? "sign-up" : "sign-in");
                }}
            >
                {mode === "sign-in" ? t("auth.switchToSignUp") : t("auth.switchToSignIn")}
            </Button>
        </form>
    );
}
