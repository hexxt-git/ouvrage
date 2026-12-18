/** Each block as percentages of the banner, from the design: left, top, width, height. */
const BLOCKS = [
    [11.5, 0, 19.3, 27.3],
    [50.2, 0, 19.2, 27.3],
    [0, 27.3, 50.2, 18.1],
    [11.5, 45.4, 19.3, 18.1],
    [50.2, 45.4, 19.2, 18.1],
    [30.8, 63.5, 9.7, 18.2],
    [50.2, 63.5, 9.6, 18.2],
    [21.2, 81.7, 29, 18.3],
    [59.8, 81.7, 9.6, 18.3],
] as const;

/** The block grid of a steel banner. Put it first in a `relative` panel, and what follows it in `relative` too. */
export function SteelBlocks() {
    return (
        <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-hidden rounded-panel"
        >
            {BLOCKS.map(([left, top, width, height]) => (
                <span
                    key={`${left}-${top}`}
                    className="absolute bg-graphite/7"
                    style={{
                        left: `${left}%`,
                        top: `${top}%`,
                        width: `${width}%`,
                        height: `${height}%`,
                    }}
                />
            ))}
        </div>
    );
}
