import type { Meta, StoryObj } from "@storybook/react-vite";
import { PRESET_IDS } from "@ouvrage/shared";
import { PresetPreview } from "./preset-preview";

const meta: Meta = { title: "App/Template previews" };
export default meta;

/** Paper stays white in dark mode. */
export const TemplatePreviews: StoryObj = {
    render: () => (
        <div className="grid max-w-273 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {PRESET_IDS.map((preset) => (
                <PresetPreview key={preset} preset={preset} />
            ))}
        </div>
    ),
};
