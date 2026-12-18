import papers from "@/assets/papers.avif";
import { useParallax } from "@/libs/parallax";

/** The signed-out pages' illustration: stacked requirement sheets, over the `GridPattern`. Decorative. */
export function AuthArt({ className }: { className?: string }) {
    const parallax = useParallax<HTMLDivElement>();
    return (
        <div aria-hidden="true" className={className} ref={parallax}>
            <div className="relative aspect-square w-full">
                <img
                    src={papers}
                    decoding="async"
                    alt=""
                    width={1024}
                    height={1024}
                    className="pointer-events-none absolute inset-0 size-full translate-x-[calc(var(--px,0)*16px)] translate-y-[calc(var(--py,0)*10px)] rotate-[calc(var(--px,0)*0.6deg)] object-cover"
                />
            </div>
        </div>
    );
}
