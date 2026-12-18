import { describe, it, expect, beforeAll } from "vitest";
import { SELF } from "cloudflare:test";
import { setupSigningKey, signedPost } from "./helpers";

beforeAll(async () => {
	await setupSigningKey();
});

describe("GET", () => {
	it("302s to the stored url", async () => {
		await signedPost({ url: "https://jackrhoa.com", slug: "abc" });

		const res = await SELF.fetch("http://localhost/abc", { redirect: "manual" });

		expect(res.status).toBe(302);
		expect(res.headers.get("Location")).toBe("https://jackrhoa.com");
	});
	it("/api/list is not treated as slug", async () => {
		const res = await SELF.fetch("http://localhost/api/list", { method: "GET" } );
		const body = await res.text();
		expect(body).toContain("links");
		expect(body).not.toContain("Invalid slug");
		expect(body).not.toContain("Slug missing");
		expect(res.status).toBe(200);
	});


})

