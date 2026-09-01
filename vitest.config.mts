import { defineWorkersProject } from "@cloudflare/vitest-pool-workers/config";
import { defineConfig } from "vitest/config";

export default defineConfig({
	test: {
		projects: [
			defineWorkersProject({
				test: {
					name: "server",
					include: ["server/tests/**/*.spec.ts"],
					poolOptions: {
						workers: {
							wrangler: { configPath: "./wrangler.jsonc" },
						},
					},
				},
			}),
			{
				test: {
					name: "cli",
					include: ["cli/tests/**/*.test.ts"],
					environment: "node",
				},
			},
		],
	},
});
