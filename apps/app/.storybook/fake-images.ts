import type { Plugin } from "vite";

const PLAN = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 700" width="1200" height="700">
<rect width="1200" height="700" fill="#e9edf2"/><g fill="#fff" stroke="#20262e" stroke-width="6">
<rect x="60" y="60" width="420" height="280"/><rect x="480" y="60" width="300" height="280"/><rect x="780" y="60" width="360" height="580"/>
<rect x="60" y="340" width="720" height="300"/></g><g fill="#bfd0e2"><rect x="100" y="100" width="80" height="120"/><rect x="220" y="100" width="80" height="120"/>
<rect x="340" y="100" width="80" height="120"/><rect x="820" y="110" width="120" height="80"/><rect x="820" y="230" width="120" height="80"/></g></svg>`;

/** Keeps the images put in a document while Storybook runs. One nobody put answers with a floor plan, and `…000.png` with nothing. */
export function fakeImages(): Plugin {
    const images = new Map<string, { type: string; bytes: Buffer }>();
    return {
        name: "fake-images",
        configureServer(server) {
            server.middlewares.use("/api/images", (request, response) => {
                const address = request.url ?? "";
                if (request.method === "PUT") {
                    const pieces: Buffer[] = [];
                    request.on("data", (piece: Buffer) => pieces.push(piece));
                    request.on("end", () => {
                        images.set(address, {
                            type: request.headers["content-type"] ?? "",
                            bytes: Buffer.concat(pieces),
                        });
                        response.end();
                    });
                    return;
                }
                const image = images.get(address);
                response.statusCode = address.endsWith("000.png") ? 404 : 200;
                response.setHeader("Content-Type", image?.type ?? "image/svg+xml");
                response.end(image?.bytes ?? PLAN);
            });
        },
    };
}
