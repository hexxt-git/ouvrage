import { useTranslation } from "react-i18next";
import { Toaster } from "@ouvrage/ui/toast";

/** The app's one toaster, labelled in the reader's language. */
export function AppToaster() {
    const { t } = useTranslation();
    return <Toaster label={t("common.notifications")} closeLabel={t("common.dismiss")} />;
}
