import { useState } from "react";
import { useTranslation } from "react-i18next";
import { NEW_PASSWORD_PATTERN, PASSWORD_MIN_LENGTH, passwordProblems } from "@ouvrage/shared";
import { Field, FieldError, FieldLabel } from "@ouvrage/ui/field";
import { PasswordInput } from "@ouvrage/ui/input";

const MAX_PROBLEMS = 3;

/** A `pattern` that only this exact text matches. */
const exactly = (text: string) =>
    [...text].map((char) => `\\u{${char.codePointAt(0)!.toString(16)}}`).join("");

/**
 * A new password, with the rules it breaks as its error, typed twice unless `confirm` is false. The form
 * reads it from the `password` field; the second only has to match.
 */
export function NewPasswordFields({
    label,
    confirm = true,
    onEdit,
}: {
    label: string;
    confirm?: boolean;
    onEdit: () => void;
}) {
    const { t } = useTranslation();
    const [password, setPassword] = useState("");
    const problems = passwordProblems(password).slice(0, MAX_PROBLEMS);
    const shared = {
        required: true,
        autoComplete: "new-password",
        showText: t("auth.show"),
        hideText: t("auth.hide"),
    } as const;

    return (
        <>
            <Field data-enter name="password">
                <FieldLabel>{label}</FieldLabel>
                <PasswordInput
                    {...shared}
                    showLabel={t("auth.showPassword")}
                    pattern={NEW_PASSWORD_PATTERN}
                    placeholder={t("auth.passwordPlaceholder")}
                    onValueChange={(value) => {
                        setPassword(value);
                        onEdit();
                    }}
                />
                <FieldError match="valueMissing" />
                <FieldError match="patternMismatch" render={<ul />} className="list-disc space-y-0.5 ps-4">
                    {problems.map((rule) => (
                        <li key={rule}>{t(`auth.passwordRules.${rule}`, { count: PASSWORD_MIN_LENGTH })}</li>
                    ))}
                </FieldError>
            </Field>
            {confirm && (
                <Field data-enter name="confirmPassword" dependsOn={password}>
                    <FieldLabel>{t("auth.confirmPassword")}</FieldLabel>
                    <PasswordInput
                        {...shared}
                        showLabel={t("auth.showConfirmPassword")}
                        pattern={password ? exactly(password) : undefined}
                        placeholder={t("auth.confirmPasswordPlaceholder")}
                        onValueChange={() => {
                            onEdit();
                        }}
                    />
                    <FieldError match="valueMissing" />
                    <FieldError match="patternMismatch">{t("auth.passwordMismatch")}</FieldError>
                </Field>
            )}
        </>
    );
}
