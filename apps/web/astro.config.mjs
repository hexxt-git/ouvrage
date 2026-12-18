import { defineConfig } from "astro/config";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
    site: process.env.PUBLIC_URL ?? "http://localhost:5190",
    i18n: {
        locales: ["en", "fr"],
        defaultLocale: "en",
        routing: { prefixDefaultLocale: false },
    },
    vite: {
        plugins: [tailwindcss()],
        server: {
            // Tailwind reaches @ouvrage/ui through node_modules, which Vite does not watch.
            watch: { ignored: ["!**/node_modules/@ouvrage/**"] },
        },
    },
});
