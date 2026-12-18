import { cn } from "@ouvrage/ui/cn";
import { LanguageSwitch } from "./language-switch";
import { ThemeSwitch } from "./theme-switch";

export function PreferencesBar({ className }: { className?: string }) {
    return (
        <div className={cn("flex flex-wrap items-center gap-2", className)}>
            <ThemeSwitch />
            <LanguageSwitch />
        </div>
    );
}
