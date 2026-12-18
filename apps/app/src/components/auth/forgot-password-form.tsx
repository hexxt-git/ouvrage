import { useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Button } from "@ouvrage/ui/button";
import { Field, FieldError, FieldLabel } from "@ouvrage/ui/field";
import { Input } from "@ouvrage/ui/input";
import { FormError } from "@/components/common/form-error";
import { authClient, unwrap } from "@/libs/auth-client";

/** Emails a code that `ResetPasswordForm` trades for a new password. */
export function ForgotPasswordForm({
    defaultEmail = "",
    onSent,
    onBack,
}: {
    defaultEmail?: string;
    onSent: (email: string) => Promise<void> | void;
    onBack: () => void;
}) {
    const { t } = useTranslation();
    const [email, setEmail] = useState(defaultEmail);
    const send = useMutation({
        mutationFn: async (address: string) => {
            await unwrap(
                authClient.emailOtp.sendVerificationOtp({ email: address, type: "forget-password" }),
            );
            await onSent(address);
        },
    });

    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        send.mutate(email.trim());
    }

    return (
        <form onSubmit={submit} className="flex w-full max-w-98.5 flex-col gap-8">
            <div data-enter className="flex flex-col gap-3">
                <h1 className="font-display text-title-fit font-semibold text-ink">
                    {t("auth.forgotTitle")}
                </h1>
                <p className="text-body font-medium text-muted">{t("auth.forgotLede")}</p>
            </div>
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
                        if (send.isError) send.reset();
                    }}
                />
                <FieldError />
            </Field>
            <div data-enter className="flex flex-col gap-3">
                <FormError error={send.error} />
                <Button type="submit" size="lg" disabled={send.isPending}>
                    {t("auth.sendCode")}
                </Button>
                <Button variant="ghost" className="-mx-4.5 self-start text-sm" onClick={onBack}>
                    {t("auth.backToSignIn")}
                </Button>
            </div>
        </form>
    );
}
