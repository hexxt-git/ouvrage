import { test } from "node:test";
import assert from "node:assert/strict";
import { describeUserAgent } from "../dist/user-agent.js";

const webkit = "AppleWebKit/537.36 (KHTML, like Gecko)";
const ios = "AppleWebKit/605.1.15 (KHTML, like Gecko)";
const mac = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)";
const windows = "Mozilla/5.0 (Windows NT 10.0; Win64; x64)";
const iphone = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X)";
const android = "Mozilla/5.0 (Linux; Android 10; K)";

test("a user agent is told as a browser and a device", () => {
    for (const [userAgent, expected] of [
        [`${mac} ${webkit} Chrome/143.0.0.0 Safari/537.36`, "Chrome · Mac"],
        [`${mac} ${ios} Version/18.5 Safari/605.1.15`, "Safari · Mac"],
        [`${windows} ${webkit} Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0`, "Edge · Windows"],
        [`${windows} ${webkit} Chrome/143.0.0.0 Safari/537.36 OPR/124.0.0.0`, "Opera · Windows"],
        ["Mozilla/5.0 (X11; Linux x86_64; rv:145.0) Gecko/20100101 Firefox/145.0", "Firefox · Linux"],
        [`${iphone} ${ios} Version/18.5 Mobile/15E148 Safari/604.1`, "Safari · iPhone"],
        [`${iphone} ${ios} CriOS/143.0.0.0 Mobile/15E148 Safari/604.1`, "Chrome · iPhone"],
        [`${android} ${webkit} Chrome/143.0.0.0 Mobile Safari/537.36`, "Chrome · Android"],
        [
            `${android} ${webkit} SamsungBrowser/29.0 Chrome/136.0.0.0 Safari/537.36`,
            "Samsung Internet · Android",
        ],
        [`${iphone} ${ios} Mobile/15E148`, "iPhone"],
        ["curl/8.7.1", null],
        ["", null],
        [null, null],
    ])
        assert.equal(describeUserAgent(userAgent), expected, String(userAgent));
});
