import { useTranslation } from "react-i18next";
import { errorMessage } from "@/libs/errors";

/** Why a submit was refused, translated; nothing while there is no error. */
export function FormError({ error }: { error: unknown }) {
    const { t } = useTranslation();
    return error ? (
        <p role="alert" className="font-display text-help font-medium text-danger">
            {errorMessage(t, error)}
        </p>
    ) : null;
}
