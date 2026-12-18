import { useTranslation } from "react-i18next";
import { PRESETS, type PresetId } from "@ouvrage/shared";
import { cn } from "@ouvrage/ui/cn";

type Sample = {
    title: string;
    subtitle: string;
    meta: string[];
    main: { heading: string; items: { title: string; text: string }[] }[];
    aside: { heading: string; lines: string[] }[];
};

/**
 * The top of a page drafted with the preset, on the grey mat of the Figma card. Laid out at twice its
 * size and scaled down, since browsers may refuse type this small. Paper stays white in dark mode.
 */
export function PresetPreview({ preset }: { preset: PresetId }) {
    const { t } = useTranslation();
    const { font, accent, numbering } = PRESETS[preset];
    const sample = t(`presets.${preset}.sample`, { returnObjects: true }) as Sample;
    const number = (index: number) =>
        numbering === "legal" ? `Article ${index + 1} — ` : numbering === "decimal" ? `${index + 1}. ` : "";
    const headingClass = "text-[8px] font-bold tracking-wide uppercase";

    return (
        <span
            aria-hidden="true"
            className="relative flex h-67 w-full justify-center overflow-hidden rounded-control bg-hover/60 pt-6.5"
        >
            <span className="block h-65 w-64.25 shrink-0 overflow-hidden rounded-[10px] bg-white">
                <span
                    className={cn(
                        "grid h-130 w-128.5 origin-top-left scale-50 grid-cols-[1fr_7.5rem] content-start gap-x-14 gap-y-7 px-9 pt-9 text-left text-[#3c3c43]",
                        font === "serif" ? "font-serif" : "font-sans",
                    )}
                >
                    <span className="flex flex-col gap-2">
                        <span className="text-[30px] leading-8 font-bold tracking-[-0.02em] text-[#111315]">
                            {sample.title}
                        </span>
                        <span className="text-[9px]">{sample.subtitle}</span>
                    </span>
                    <span className="flex flex-col pt-1 text-[8px] leading-3 text-[#111315]">
                        {sample.meta.map((line) => (
                            <span key={line}>{line}</span>
                        ))}
                    </span>
                    <span className="flex flex-col gap-6">
                        {sample.main.map((section, index) => (
                            <span key={section.heading} className="flex flex-col gap-3">
                                <span className={headingClass} style={{ color: accent }}>
                                    {number(index)}
                                    {section.heading}
                                </span>
                                {section.items.map((item) => (
                                    <span key={item.title} className="flex flex-col gap-1">
                                        <span className="text-[11px] leading-3.5 font-bold text-[#111315]">
                                            {item.title}
                                        </span>
                                        <span className="text-[8.5px] leading-3">{item.text}</span>
                                    </span>
                                ))}
                            </span>
                        ))}
                    </span>
                    <span className="flex flex-col gap-7">
                        {sample.aside.map((section) => (
                            <span key={section.heading} className="flex flex-col gap-2.5">
                                <span className={headingClass} style={{ color: accent }}>
                                    {section.heading}
                                </span>
                                {section.lines.map((line) => (
                                    <span key={line} className="text-[8.5px] leading-3">
                                        {line}
                                    </span>
                                ))}
                            </span>
                        ))}
                    </span>
                </span>
            </span>
        </span>
    );
}
