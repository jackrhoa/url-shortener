import { describe, it, expect } from "vitest";
import { env, SELF } from "cloudflare:test";

describe("GET", () => {
	it("302s to the stored url", async () => {
		await env.LINKS.put("abc", "https://jackrhoa.com");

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

