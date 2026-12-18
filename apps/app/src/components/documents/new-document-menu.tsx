import { useNavigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { buttonClass } from "@ouvrage/ui/button";
import { Icon } from "@ouvrage/ui/icon";
import {
    Menu,
    MenuContent,
    MenuGroup,
    MenuGroupLabel,
    MenuItem,
    MenuSeparator,
    MenuTrigger,
} from "@ouvrage/ui/menu";
import { useProjects } from "@/components/projects/use-projects";

/** A document is written in a project, so a new one starts with which. */
export function NewDocumentMenu() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const { projects } = useProjects({});
    return (
        <Menu>
            <MenuTrigger className={buttonClass("primary", "lg")}>
                <Icon name="add" />
                {t("projects.newDocument")}
            </MenuTrigger>
            <MenuContent align="end" sideOffset={6} className="w-76">
                {!!projects?.length && (
                    <>
                        <MenuGroup className="relative max-h-72 overflow-y-auto">
                            <MenuGroupLabel>{t("documents.inProject")}</MenuGroupLabel>
                            {projects.map(({ id, name }) => (
                                <MenuItem
                                    key={id}
                                    value={id}
                                    onSelect={() =>
                                        void navigate({ to: "/projects/$id/new", params: { id } })
                                    }
                                >
                                    <Icon name="folder" className="text-ink-soft" />
                                    <span className="truncate">{name}</span>
                                </MenuItem>
                            ))}
                        </MenuGroup>
                        <MenuSeparator />
                    </>
                )}
                <MenuItem value="new" onSelect={() => void navigate({ to: "/projects/new" })}>
                    <Icon name="add" className="text-ink-soft" />
                    {t("projects.new")}
                </MenuItem>
            </MenuContent>
        </Menu>
    );
}
