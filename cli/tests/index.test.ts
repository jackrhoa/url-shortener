import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";
import { createServer, type IncomingMessage, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { generateKeyPairSync } from "node:crypto";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const run = promisify(execFile);

const CLI = resolve(import.meta.dirname, "../index.ts");

const STORED_LINKS = {
	links: [
		{ slug: "abc", url: "https://jackrhoa.com" },
		{ slug: "blog", url: "https://jackrhoa.com/blog" },
	],
};

type ReceivedRequest = { method: string; url: string; headers: IncomingMessage["headers"] };

let server: Server;
let baseUrl: string;
let keyDir: string;
let keyPath: string;
let received: ReceivedRequest[] = [];

beforeAll(async () => {
	keyDir = mkdtempSync(join(tmpdir(), "url-shortener-key-"));
	keyPath = join(keyDir, "ed25519.pem");
	const { privateKey } = generateKeyPairSync("ed25519");
	writeFileSync(keyPath, privateKey.export({ type: "pkcs8", format: "pem" }) as string);

	server = createServer((req, res) => {
		received.push({ method: req.method ?? "", url: req.url ?? "", headers: req.headers });

		if (req.method === "GET" && req.url === "/api/list") {
			res.writeHead(200, { "Content-Type": "application/json" });
			res.end(JSON.stringify(STORED_LINKS));
			return;
		}

		res.writeHead(404, { "Content-Type": "text/plain" });
		res.end("not found");
	});

	await new Promise<void>((resolvePromise) => {
		server.listen(0, "127.0.0.1", resolvePromise);
	});
	baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(async () => {
	await new Promise<void>((resolvePromise, rejectPromise) => {
		server.close((err) => (err ? rejectPromise(err) : resolvePromise()));
	});
	rmSync(keyDir, { recursive: true, force: true });
});

beforeEach(() => {
	received = [];
});

function runCli(...args: string[]) {
	return run(process.execPath, [CLI, ...args], {
		env: { ...process.env, SHORTENER_URL: baseUrl, SHORTENER_KEY: keyPath },
	});
}

describe("cli list", () => {
	it("prints the links the server returned", async () => {
		const { stdout } = await runCli("list");

		expect(stdout).toContain("abc");
		expect(stdout).toContain("https://jackrhoa.com");
		expect(stdout).toContain("blog");
		expect(stdout).toContain("https://jackrhoa.com/blog");
	});

	it("does not print a raw function or object placeholder", async () => {
		const { stdout } = await runCli("list");

		expect(stdout).not.toContain("[Function");
		expect(stdout).not.toContain("[object Promise]");
	});

	it("sends a signed GET to /api/list with no body", async () => {
		await runCli("list");

		expect(received).toHaveLength(1);
		expect(received[0].method).toBe("GET");
		expect(received[0].url).toBe("/api/list");
		expect(received[0].headers["x-signature"]).toBeTruthy();
		expect(received[0].headers["x-timestamp"]).toMatch(/^\d+$/);
		expect(received[0].headers["content-length"]).toBeUndefined();
	});

	it("exits non-zero and reports the status when the server rejects", async () => {
		await expect(
			run(process.execPath, [CLI, "list"], {
				env: { ...process.env, SHORTENER_URL: `${baseUrl}/nope`, SHORTENER_KEY: keyPath },
			}),
		).rejects.toMatchObject({ code: 1, stderr: expect.stringContaining("404") });
	});
});
