import type { KnowledgeArea } from "@ouvrage/shared";
import type { IconName } from "@ouvrage/ui/icon";

export const AREA_ICONS: Record<KnowledgeArea, IconName> = {
    procurement: "sealed-document",
    building: "crane",
    digital: "database",
    business: "tax-receipt",
    craft: "list-pencil",
};
