import type { StorybookConfig } from "@storybook/react-vite";
import { fakeImages } from "./fake-images";

/** The app's vite config minus the router plugin (a story renders a component, not a route) and the dev proxy. */
const config: StorybookConfig = {
    stories: ["../src/**/*.stories.@(ts|tsx)", "../../../packages/ui/src/**/*.stories.@(ts|tsx)"],
    core: { disableTelemetry: true },
    framework: { name: "@storybook/react-vite", options: {} },
    viteFinal: async (config) => ({
        ...config,
        base: "./",
        server: { ...config.server, proxy: undefined },
        plugins: [
            fakeImages(),
            ...(config.plugins ?? []).filter(
                (plugin) =>
                    !(
                        plugin &&
                        typeof plugin === "object" &&
                        "name" in plugin &&
                        String(plugin.name).includes("router")
                    ),
            ),
        ],
    }),
};

export default config;
