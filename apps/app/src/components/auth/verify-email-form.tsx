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

export function VerifyEmailForm({
    email,
    onVerified,
    onBack,
}: {
    email: string;
    onVerified: () => Promise<void> | void;
    onBack: () => void;
}) {
    const { t } = useTranslation();
    const [code, setCode] = useState("");
    const [cooldown, restartCooldown] = useCooldown(60);

    const verify = useMutation({
        mutationFn: async (otp: string) => {
            await unwrap(authClient.emailOtp.verifyEmail({ email, otp }));
            await onVerified();
        },
    });
    const resend = useMutation({
        mutationFn: () =>
            unwrap(authClient.emailOtp.sendVerificationOtp({ email, type: "email-verification" })),
        onSuccess: () => {
            setCode("");
            restartCooldown();
            toast.success(t("auth.resent"));
        },
    });

    const submitCode = (otp: string) => {
        if (!verify.isPending) verify.mutate(otp);
    };

    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        submitCode(code);
    }

    return (
        <form onSubmit={submit} className="flex w-full max-w-98.5 flex-col gap-8">
            <div data-enter className="flex flex-col gap-3">
                <h1 className="font-display text-title-fit font-semibold text-ink">
                    {t("auth.verifyTitle")}
                </h1>
                <p className="text-body font-medium text-muted">
                    {t("auth.verifyLede", { count: OTP_LENGTH, email })}
                </p>
            </div>
            <Field data-enter name="code" invalid={verify.isError ? true : undefined}>
                <FieldLabel>{t("auth.code")}</FieldLabel>
                <OTPInput
                    maxLength={OTP_LENGTH}
                    required
                    value={code}
                    onValueChange={(value) => {
                        setCode(value);
                        if (verify.isError) verify.reset();
                        if (!resend.isPending) resend.reset();
                    }}
                    onValueCommit={submitCode}
                />
                <FieldError />
            </Field>
            <div data-enter className="flex flex-col gap-3">
                <FormError error={verify.error ?? resend.error} />
                <Button type="submit" size="lg" disabled={verify.isPending || code.length < OTP_LENGTH}>
                    {t("auth.verify")}
                </Button>
                <div className="-mx-4.5 flex flex-wrap justify-between">
                    <Button variant="ghost" className="text-sm" onClick={onBack}>
                        {t("auth.useAnotherEmail")}
                    </Button>
                    <Button
                        variant="ghost"
                        className="text-sm"
                        disabled={cooldown > 0 || resend.isPending}
                        onClick={() => {
                            verify.reset();
                            resend.mutate();
                        }}
                    >
                        {cooldown > 0 ? t("auth.resendIn", { seconds: cooldown }) : t("auth.resend")}
                    </Button>
                </div>
            </div>
        </form>
    );
}
