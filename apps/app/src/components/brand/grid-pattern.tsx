import { cn } from "@ouvrage/ui/cn";
import { useParallax } from "@/libs/parallax";

type Block = readonly [x: number, y: number, width: number, height: number];

/** Figma 15:39123 inside its 1420 px card: the pattern's own box, then each block in card pixels. */
const ONBOARDING_BOX = { x: 661, y: 214, width: 954.52, height: 285.89 };

const ONBOARDING_BLOCKS: readonly Block[] = [
    [661, 339.4, 423.92, 33.22],
    [1297.34, 405.84, 105.75, 33.22],
    [1297.34, 472.28, 105.75, 13.57],
    [1084.92, 214, 424.38, 62.7],
    [1084.92, 339.4, 211.96, 33.22],
    [1085.38, 405.84, 106.21, 33.22],
    [1085.38, 472.28, 106.21, 13.57],
    [872.96, 276.7, 211.96, 62.7],
    [872.96, 372.62, 211.96, 33.22],
    [1403.09, 439.06, 106.21, 33.22],
    [1403.09, 485.85, 212.43, 14.04],
    [1297.34, 276.7, 211.96, 62.7],
    [1297.34, 372.62, 211.96, 33.22],
    [979.64, 439.06, 211.96, 33.22],
    [979.64, 485.85, 105.75, 14.04],
    [1191.6, 439.06, 105.75, 33.22],
    [1191.6, 485.85, 105.75, 14.04],
];

/** The login card's pattern (Figma 15:37830 and 15:37867): the same blocks, smaller, under a thin strip. */
const LOGIN_BOX = { x: 654, y: 216, width: 684.07, height: 358.89 };
const LOGIN_MAIN_Y = 370;
const LOGIN_SCALE = LOGIN_BOX.width / ONBOARDING_BOX.width;

const LOGIN_BLOCKS: readonly Block[] = [
    ...ONBOARDING_BLOCKS.map(([x, y, width, height]): Block => [
        LOGIN_BOX.x + (x - ONBOARDING_BOX.x) * LOGIN_SCALE,
        LOGIN_MAIN_Y + (y - ONBOARDING_BOX.y) * LOGIN_SCALE,
        width * LOGIN_SCALE,
        height * LOGIN_SCALE,
    ]),
    [710, 216, 76.1, 11.93],
    [786.1, 216, 37.96, 11.93],
    [862.02, 216, 38.13, 11.93],
    [747.96, 227.93, 38.13, 4.87],
    [824.06, 227.93, 37.96, 4.87],
    [710, 232.8, 37.96, 5.04],
    [786.1, 232.8, 37.96, 5.04],
    [862.02, 232.8, 76.26, 5.04],
];

const VARIANTS = {
    onboarding: {
        box: ONBOARDING_BOX,
        blocks: ONBOARDING_BLOCKS,
        className: "left-[45.8%] aspect-[954.52/285.89] w-[67.2%] -translate-y-1/2",
    },
    login: {
        box: LOGIN_BOX,
        blocks: LOGIN_BLOCKS,
        // Capped like `AuthArt`, which it sits behind; its middle is 52 px below the card's in Figma.
        className: "left-[46.06%] aspect-[684.07/358.89] w-[min(684px,48.2%)] -translate-y-[35.4%]",
    },
};

const percent = (value: number, of: number) => `${(value / of) * 100}%`;

/**
 * The faint block grid on the right of the signed-out (`login`) and onboarding pages, always at the
 * same place in its card. Put it first in a `Frame`, whose edge crops it. Still, unless
 * `followPointer` makes it drift against the pointer. Decorative.
 */
export function GridPattern({
    variant,
    followPointer = false,
}: {
    variant: keyof typeof VARIANTS;
    followPointer?: boolean;
}) {
    const parallax = useParallax<HTMLDivElement>(followPointer);
    const { box, blocks, className } = VARIANTS[variant];
    return (
        <div
            aria-hidden="true"
            ref={parallax}
            // Half the height of a card that fits the window (its wordmark is 12.62% as tall as it is
            // wide), so a taller page grows downwards and leaves the pattern where it was.
            className={cn(
                "pointer-events-none absolute top-[calc((100dvh-30px-(100vw-20px)*0.1262)/2)] hidden lg:block",
                className,
            )}
        >
            <div className="absolute inset-0 translate-x-[calc(var(--px,0)*-10px)] translate-y-[calc(var(--py,0)*-6px)]">
                {blocks.map(([x, y, width, height]) => (
                    <span
                        key={`${x}-${y}`}
                        className="absolute bg-mark/60 dark:bg-ink/4"
                        style={{
                            left: percent(x - box.x, box.width),
                            top: percent(y - box.y, box.height),
                            width: percent(width, box.width),
                            height: percent(height, box.height),
                        }}
                    />
                ))}
            </div>
        </div>
    );
}
