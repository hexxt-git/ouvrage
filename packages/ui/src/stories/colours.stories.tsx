import type { Meta, StoryObj } from "@storybook/react-vite";

const meta: Meta = { title: "Foundations/Colours" };
export default meta;

const GROUPS = {
    Backgrounds: [
        ["ground", "bg-ground", "The steel page behind every card"],
        ["surface", "bg-surface", "Cards, popups, inputs"],
        ["raised", "bg-raised", "Hovered rows, current sidebar entry"],
        ["hover", "bg-hover", "Hovered and open controls"],
        ["mark", "bg-mark", "Wordmark and grid pattern"],
    ],
    Text: [
        ["ink", "bg-ink", "Titles and main text"],
        ["ink-soft", "bg-ink-soft", "Secondary text and icons"],
        ["muted", "bg-muted", "Captions and hints"],
        ["link", "bg-link", "Links, the selected choice"],
    ],
    Lines: [
        ["line", "bg-line", "Input borders, row separators"],
        ["line-strong", "bg-line-strong", "Card borders"],
        ["table-line", "bg-table-line", "Table borders"],
        ["edge", "bg-edge", "Buttons and popups"],
        ["ring", "bg-ring", "Keyboard focus"],
    ],
    Brand: [
        ["brand", "bg-brand", "Primary button"],
        ["brand-hover", "bg-brand-hover", "Primary button, hovered"],
        ["brand-ink", "bg-brand-ink", "Button labels"],
        ["graphite", "bg-graphite", "Avatars"],
    ],
    Status: [
        ["positive", "bg-positive", "Success text"],
        ["positive-soft", "bg-positive-soft", "Behind success text"],
        ["waiting", "bg-waiting", "Pending text"],
        ["waiting-soft", "bg-waiting-soft", "Behind pending text"],
        ["negative", "bg-negative", "Problem text in a pill"],
        ["negative-soft", "bg-negative-soft", "Behind problem text"],
        ["danger", "bg-danger", "Errors, destructive actions"],
        ["danger-ink", "bg-danger-ink", "Text on danger"],
    ],
    Data: [
        ["chart-1", "bg-chart-1", "First bar of a chart"],
        ["chart-2", "bg-chart-2", "Second bar"],
        ["chart-3", "bg-chart-3", "Third bar"],
        ["person-1", "bg-person-1", "Tinted avatars, white text"],
        ["person-2", "bg-person-2", "Tinted avatars"],
        ["person-3", "bg-person-3", "Tinted avatars"],
        ["person-4", "bg-person-4", "Tinted avatars"],
        ["person-5", "bg-person-5", "Tinted avatars"],
    ],
} as const;

export const Colours: StoryObj = {
    render: () => (
        <div className="flex flex-col gap-10">
            {Object.entries(GROUPS).map(([group, swatches]) => (
                <section key={group} className="flex flex-col gap-4">
                    <h2 className="font-display text-label font-semibold">{group}</h2>
                    <ul className="grid grid-cols-[repeat(auto-fill,minmax(11rem,1fr))] gap-4">
                        {swatches.map(([token, className, use]) => (
                            <li key={token} className="overflow-hidden rounded-card border border-edge">
                                <div className={`h-16 border-b border-edge ${className}`} />
                                <div className="flex flex-col gap-1 p-3 font-display">
                                    <span className="text-sm font-semibold">{token}</span>
                                    <span className="text-help font-medium text-muted">{use}</span>
                                </div>
                            </li>
                        ))}
                    </ul>
                </section>
            ))}
        </div>
    ),
};
