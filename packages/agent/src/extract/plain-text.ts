/** Text in whatever encoding an old editor left it. */
export function decode(bytes: Uint8Array): string {
    const as = (encoding: string, options?: { fatal: boolean }) =>
        new TextDecoder(encoding, options).decode(bytes).replace(/\r\n?/g, "\n").replaceAll("\0", "");
    if (bytes[0] === 0xff && bytes[1] === 0xfe) return as("utf-16le");
    if (bytes[0] === 0xfe && bytes[1] === 0xff) return as("utf-16be");
    const head = bytes.subarray(0, 4000);
    const zeros = [0, 0];
    head.forEach((byte, at) => void (byte === 0 && zeros[at % 2]!++));
    if (zeros[1]! > head.length / 6) return as("utf-16le");
    if (zeros[0]! > head.length / 6) return as("utf-16be");
    try {
        return as("utf-8", { fatal: true });
    } catch {
        // Accents stand alone between plain letters in French; Arabic letters come in rows.
        let high = 0;
        let paired = 0;
        bytes.forEach((byte, at) => {
            if (byte < 0xc0) return;
            high++;
            if ((bytes[at - 1] ?? 0) >= 0xc0 || (bytes[at + 1] ?? 0) >= 0xc0) paired++;
        });
        return as(paired > high / 2 ? "windows-1256" : "windows-1252");
    }
}
