import { cpSync } from "node:fs";

/** Production only copies `dist`, so the fonts (and their licences) go in it. */
cpSync(new URL("../fonts", import.meta.url), new URL("../dist/fonts", import.meta.url), { recursive: true });
