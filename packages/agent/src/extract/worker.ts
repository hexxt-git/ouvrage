import { parentPort, workerData } from "node:worker_threads";
import { extract } from "./extract.js";

/** Reads one file and ends. A file made to hang or to fill the memory takes this thread down, not the server. */
const { name, bytes } = workerData as { name: string; bytes: Uint8Array };
try {
    parentPort!.postMessage({ extracted: await extract(name, bytes) });
} catch (error) {
    const { name: kind, message } = error as Error;
    parentPort!.postMessage({ failed: { kind, message } });
}
