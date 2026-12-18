import { useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from "@ouvrage/shared";
import { Button } from "@ouvrage/ui/button";
import { Field, FieldError, FieldLabel } from "@ouvrage/ui/field";
import { Input, PasswordInput } from "@ouvrage/ui/input";
import { FormError } from "@/components/common/form-error";
import { LawNote } from "@/components/common/law";
import { authClient, unwrap, type AuthError } from "@/libs/auth-client";

export function SignInForm({
    defaultEmail = "",
    onSignedIn,
    onVerify,
    onForgotPassword,
    onSignUp,
}: {
    defaultEmail?: string;
    onSignedIn: () => Promise<void> | void;
    /** The address must be confirmed with an emailed code before the account can sign in. */
    onVerify: (email: string) => Promise<void> | void;
    onForgotPassword: (email: string) => void;
    onSignUp: (email: string) => void;
}) {
    const { t } = useTranslation();
    const [email, setEmail] = useState(defaultEmail);

    const signIn = useMutation({
        mutationFn: async (input: { email: string; password: string }) => {
            try {
                await unwrap(authClient.signIn.email(input));
            } catch (error) {
                if ((error as AuthError).code !== "EMAIL_NOT_VERIFIED") throw error;
                await unwrap(
                    authClient.emailOtp.sendVerificationOtp({
                        email: input.email,
                        type: "email-verification",
                    }),
                );
                return onVerify(input.email);
            }
            return onSignedIn();
        },
    });

    const clearError = () => {
        if (signIn.isError) signIn.reset();
    };

    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const password = String(new FormData(event.currentTarget).get("password") ?? "");
        signIn.mutate({ email: email.trim(), password });
    }

    return (
        <form onSubmit={submit} className="flex w-full max-w-98.5 flex-col gap-8">
            <div data-enter className="flex flex-col gap-3">
                <h1 className="font-display text-title font-semibold text-ink">{t("auth.signInTitle")}</h1>
                <p className="text-body font-medium text-muted">{t("auth.lede")}</p>
            </div>
            <div className="flex flex-col gap-4">
                <Field data-enter name="email">
                    <FieldLabel>{t("auth.email")}</FieldLabel>
                    <Input
                        type="email"
                        autoComplete="email"
                        placeholder={t("auth.emailPlaceholder")}
                        required
                        value={email}
                        onValueChange={(value) => {
                            setEmail(value);
                            clearError();
                        }}
                    />
                    <FieldError />
                </Field>
                <Field data-enter name="password">
                    <div className="flex items-baseline justify-between gap-3">
                        <FieldLabel>{t("auth.password")}</FieldLabel>
                        <Button
                            variant="ghost"
                            className="-me-2 h-auto px-2 py-0.5 text-help text-ink-soft"
                            onClick={() => onForgotPassword(email.trim())}
                        >
                            {t("auth.forgotPassword")}
                        </Button>
                    </div>
                    <PasswordInput
                        required
                        pattern={`.{${PASSWORD_MIN_LENGTH},${PASSWORD_MAX_LENGTH}}`}
                        autoComplete="current-password"
                        placeholder={t("auth.passwordPlaceholder")}
                        showLabel={t("auth.showPassword")}
                        showText={t("auth.show")}
                        hideText={t("auth.hide")}
                        onValueChange={clearError}
                    />
                    <FieldError match="valueMissing" />
                    <FieldError match="patternMismatch">{t("errors.PASSWORD_TOO_SHORT")}</FieldError>
                </Field>
            </div>
            <div data-enter className="relative flex flex-col gap-3">
                <FormError error={signIn.error} />
                <Button type="submit" size="lg" disabled={signIn.isPending}>
                    {t("auth.signIn")}
                </Button>
                {/* Outside the flow: the design centres the form without this link. */}
                <Button
                    variant="ghost"
                    className="absolute inset-x-0 top-full mt-3"
                    onClick={() => onSignUp(email.trim())}
                >
                    {t("auth.switchToSignUp")}
                </Button>
                <LawNote
                    about="account"
                    official
                    className="absolute inset-x-0 top-full mt-17 text-center [@media(max-height:680px)]:hidden"
                />
            </div>
        </form>
    );
}
