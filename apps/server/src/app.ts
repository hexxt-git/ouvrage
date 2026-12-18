import express, { type ErrorRequestHandler } from "express";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { toNodeHandler } from "better-auth/node";
import { AUTH_BASE_PATH, TRPC_BASE_PATH } from "@ouvrage/shared";
import {
    AppDataSource,
    appRouter,
    auth,
    createContext,
    findImage,
    IMAGE_CACHE_SECONDS,
    logger,
} from "@ouvrage/api";

export function createApp() {
    const app = express();
    app.disable("x-powered-by");

    app.use((req, res, next) => {
        const started = performance.now();
        res.on("finish", () => {
            if (req.path === "/api/health") return;
            logger.info("request", {
                method: req.method,
                path: req.path,
                status: res.statusCode,
                ms: Math.round(performance.now() - started),
            });
        });
        next();
    });

    // Better Auth reads the raw body itself: it must be mounted before any body parser.
    app.all(`${AUTH_BASE_PATH}/*splat`, toNodeHandler(auth));

    app.get("/api/health", async (_req, res) => {
        try {
            const pending = await AppDataSource.showMigrations();
            res.status(pending ? 503 : 200).json({ status: pending ? "migrations pending" : "ok" });
        } catch (error) {
            logger.error("health: database unreachable", { error });
            res.status(503).json({ status: "error" });
        }
    });

    // The address of an image in a document lasts; the link it leads to is signed anew for each member who opens it.
    app.get("/api/images/:organizationId/:file", async (req, res) => {
        const url = await findImage(await createContext({ req }), req.path);
        if (!url) return void res.status(404).set("Cache-Control", "no-store").json({ error: "not found" });
        res.set("Cache-Control", `private, max-age=${IMAGE_CACHE_SECONDS}`).redirect(302, url);
    });

    app.use(
        TRPC_BASE_PATH,
        createExpressMiddleware({
            router: appRouter,
            createContext,
            onError({ error, path }) {
                if (error.code === "INTERNAL_SERVER_ERROR")
                    logger.error("trpc: internal error", { path, error });
            },
        }),
    );

    app.use("/api", (_req, res) => void res.status(404).json({ error: "not found" }));

    const onError: ErrorRequestHandler = (error, req, res, _next) => {
        logger.error("request failed", { path: req.path, error });
        if (res.headersSent) return void res.end();
        res.status(500).json({ error: "internal error" });
    };
    app.use(onError);

    return app;
}
