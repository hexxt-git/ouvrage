import { useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Button } from "@ouvrage/ui/button";
import { Field, FieldError, FieldLabel } from "@ouvrage/ui/field";
import { Input } from "@ouvrage/ui/input";
import { FormError } from "@/components/common/form-error";
import { LawCheck } from "@/components/common/law";
import { authClient, unwrap } from "@/libs/auth-client";
import { NewPasswordFields } from "./new-password-fields";

export function SignUpForm({
    defaultEmail = "",
    onSignedUp,
    onSignIn,
}: {
    defaultEmail?: string;
    /** The account exists; its address still has to be confirmed with the emailed code. */
    onSignedUp: (email: string) => Promise<void> | void;
    onSignIn: (email: string) => void;
}) {
    const { t } = useTranslation();
    const [email, setEmail] = useState(defaultEmail);

    const signUp = useMutation({
        mutationFn: async (input: { name: string; email: string; password: string }) => {
            await unwrap(authClient.signUp.email(input));
            await onSignedUp(input.email);
        },
    });

    const clearError = () => {
        if (signUp.isError) signUp.reset();
    };

    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        signUp.mutate({
            name: String(form.get("name") ?? "").trim(),
            email: email.trim(),
            password: String(form.get("password") ?? ""),
        });
    }

    return (
        <form onSubmit={submit} className="flex w-full max-w-98.5 flex-col gap-6 compact:gap-4">
            <div data-enter className="flex flex-col gap-3">
                <h1 className="font-display text-title-fit font-semibold text-ink">
                    {t("auth.signUpTitle")}
                </h1>
                <p className="text-body font-medium text-muted compact:hidden">{t("auth.lede")}</p>
            </div>
            <div className="flex flex-col gap-4 compact:gap-3">
                <Field
                    data-enter
                    name="name"
                    check={(value) => (value.trim() ? undefined : t("errors.blank"))}
                >
                    <FieldLabel>{t("auth.name")}</FieldLabel>
                    <Input
                        autoComplete="name"
                        placeholder={t("auth.namePlaceholder")}
                        required
                        maxLength={120}
                        onValueChange={() => {
                            clearError();
                        }}
                    />
                    <FieldError />
                </Field>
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
                <NewPasswordFields label={t("auth.password")} confirm={false} onEdit={clearError} />
                <LawCheck />
            </div>
            <div data-enter className="flex flex-col gap-3">
                <FormError error={signUp.error} />
                <Button type="submit" size="lg" disabled={signUp.isPending}>
                    {t("auth.signUp")}
                </Button>
                <Button variant="ghost" className="-mb-3" onClick={() => onSignIn(email.trim())}>
                    {t("auth.switchToSignIn")}
                </Button>
            </div>
        </form>
    );
}
