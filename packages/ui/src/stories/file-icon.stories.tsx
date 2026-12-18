import type { Meta, StoryObj } from "@storybook/react-vite";
import { FileIcon } from "../components/file-icon";

const meta: Meta = { title: "Components/File icon" };
export default meta;

const GLYPHS = [
    "gavel",
    "drafting-compass",
    "target",
    "briefcase",
    "code-window",
    "document-flowchart",
    "other",
] as const;

export const FileIcons: StoryObj = {
    name: "File icon",
    render: () => (
        <div className="flex flex-col gap-6">
            {(["lg", "md"] as const).map((size) => (
                <div key={size} className="flex gap-6">
                    {GLYPHS.map((glyph) => (
                        <FileIcon key={glyph} glyph={glyph} size={size} />
                    ))}
                </div>
            ))}
            <div className="flex gap-6 rounded-card bg-brand p-6">
                {GLYPHS.map((glyph) => (
                    <FileIcon key={glyph} glyph={glyph} size="lg" tone="onBrand" />
                ))}
            </div>
        </div>
    ),
};
