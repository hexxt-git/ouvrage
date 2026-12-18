import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import babel from "@rolldown/plugin-babel";
import tailwindcss from "@tailwindcss/vite";
import { tanstackRouter } from "@tanstack/router-plugin/vite";

export default defineConfig({
    base: "/app/",
    envDir: "../..",
    plugins: [
        // Generates routeTree.gen.ts from src/routes; it has to run before react.
        tanstackRouter({ target: "react", autoCodeSplitting: true }),
        react(),
        babel({ presets: [reactCompilerPreset()] }),
        tailwindcss(),
    ],
    resolve: {
        alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
    },
    server: {
        port: 5190,
        strictPort: true,
        // Tailwind reaches @ouvrage/ui through node_modules, which Vite does not watch.
        watch: { ignored: ["!**/node_modules/@ouvrage/**"] },
        proxy: {
            "/api": "http://localhost:4460",
            // RustFS; the Host header stays, since links are signed for this origin.
            "/files": { target: "http://localhost:9010", changeOrigin: false },
            // Everything outside /app/ is the Astro landing.
            "^/(?!app(/|$)|api/|files/)": "http://localhost:4340",
        },
    },
});
