import { useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { OTP_LENGTH } from "@ouvrage/shared";
import { Button } from "@ouvrage/ui/button";
import { Field, FieldError, FieldLabel } from "@ouvrage/ui/field";
import { OTPInput } from "@ouvrage/ui/otp-input";
import { toast } from "@ouvrage/ui/toast";
import { FormError } from "@/components/common/form-error";
import { authClient, unwrap } from "@/libs/auth-client";
import { useCooldown } from "@/libs/cooldown";
import { NewPasswordFields } from "./new-password-fields";

/** Trades the emailed code and a new password; every session is signed out after. */
export function ResetPasswordForm({
    email,
    onDone,
    onBack,
}: {
    email: string;
    onDone: () => Promise<void> | void;
    onBack: () => void;
}) {
    const { t } = useTranslation();
    const [code, setCode] = useState("");
    const [cooldown, restartCooldown] = useCooldown(60);

    const reset = useMutation({
        mutationFn: async (password: string) => {
            await unwrap(authClient.emailOtp.resetPassword({ email, otp: code, password }));
            await onDone();
        },
    });
    const resend = useMutation({
        mutationFn: () => unwrap(authClient.emailOtp.sendVerificationOtp({ email, type: "forget-password" })),
        onSuccess: () => {
            restartCooldown();
            toast.success(t("auth.resent"));
        },
    });

    const clearError = () => {
        if (reset.isError) reset.reset();
        if (resend.isError) resend.reset();
    };

    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        reset.mutate(String(new FormData(event.currentTarget).get("password") ?? ""));
    }

    return (
        <form onSubmit={submit} className="flex w-full max-w-98.5 flex-col gap-6 short:gap-5">
            <div data-enter className="flex flex-col gap-3">
                <h1 className="font-display text-title-fit font-semibold text-ink">
                    {t("auth.forgotTitle")}
                </h1>
                <p className="text-body font-medium text-muted">{t("auth.resetLede", { email })}</p>
            </div>
            <div className="flex flex-col gap-4 short:gap-3">
                <Field data-enter name="code">
                    <FieldLabel>{t("auth.code")}</FieldLabel>
                    <OTPInput
                        maxLength={OTP_LENGTH}
                        required
                        value={code}
                        onValueChange={(value) => {
                            setCode(value);
                            clearError();
                        }}
                    />
                    <FieldError />
                </Field>
                <NewPasswordFields label={t("auth.newPassword")} onEdit={clearError} />
            </div>
            <div data-enter className="flex flex-col gap-3">
                <FormError error={reset.error ?? resend.error} />
                <Button type="submit" size="lg" disabled={reset.isPending}>
                    {t("auth.resetPassword")}
                </Button>
                <div className="-mx-4.5 flex flex-wrap justify-between">
                    <Button variant="ghost" className="text-sm" onClick={onBack}>
                        {t("auth.backToSignIn")}
                    </Button>
                    <Button
                        variant="ghost"
                        className="text-sm"
                        disabled={cooldown > 0 || resend.isPending}
                        onClick={() => resend.mutate()}
                    >
                        {cooldown > 0 ? t("auth.resendIn", { seconds: cooldown }) : t("auth.resend")}
                    </Button>
                </div>
            </div>
        </form>
    );
}
