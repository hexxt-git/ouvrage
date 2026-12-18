import type { Meta, StoryObj } from "@storybook/react-vite";

const meta: Meta = { title: "Foundations/Typography" };
export default meta;

const STYLES = [
    ["text-title", "font-display text-title font-semibold", "The login title"],
    ["text-title-fit", "font-display text-title-fit font-semibold", "Other signed-out titles, on one line"],
    ["text-heading", "font-display text-heading font-bold", "Workspace page titles"],
    ["text-subtitle", "font-display text-subtitle font-medium", "The line under a title"],
    ["text-nav", "font-display text-nav font-medium", "Sidebar entries"],
    ["text-body", "font-sans text-body font-medium", "Running text, Instrument Sans"],
    ["text-label", "font-display text-label font-semibold", "Field labels"],
    ["text-control", "font-display text-control font-medium", "Text inside inputs"],
    ["text-button", "font-display text-button font-semibold", "Button labels"],
    ["text-help", "font-display text-help font-medium", "Hints, errors, captions"],
] as const;

export const Typography: StoryObj = {
    render: () => (
        <dl>
            {STYLES.map(([token, className, use]) => (
                <div
                    key={token}
                    className="grid gap-x-8 gap-y-2 border-b border-line-strong py-5 last:border-0 sm:grid-cols-[14rem_1fr] sm:items-center"
                >
                    <dt className="flex flex-col gap-1 font-display">
                        <span className="text-sm font-semibold">{token}</span>
                        <span className="text-help font-medium text-muted">{use}</span>
                    </dt>
                    <dd className={className}>Every requirement, in one place</dd>
                </div>
            ))}
        </dl>
    ),
};
