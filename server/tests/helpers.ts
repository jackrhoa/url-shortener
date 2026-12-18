import { expect } from "vitest";
import { env } from "cloudflare:test";
import worker from "../index";
import { buildCanonical } from "../../shared/canonical";
import { bytesToBase64url } from "../../shared/base64url";
import { sha256Hex } from "../../shared/hash";

let privateKey: CryptoKey;

export async function setupSigningKey(): Promise<CryptoKey> {
	const pair = (await crypto.subtle.generateKey({ name: "Ed25519" }, true, [
		"sign",
		"verify",
	])) as CryptoKeyPair;
	privateKey = pair.privateKey;
	env.PUBLIC_KEY = bytesToBase64url(
		(await crypto.subtle.exportKey("raw", pair.publicKey)) as ArrayBuffer,
	);
	return privateKey;
}

export async function signedPost(
	body: unknown,
	overrides: { timestamp?: string; signature?: string } = {},
) {
	const bodyText = JSON.stringify(body);
	const timestamp = overrides.timestamp ?? Math.floor(Date.now() / 1000).toString();

	const bodyHash = await sha256Hex(bodyText);
	const canonical = buildCanonical(timestamp, "POST", "/", bodyHash);
	const signature =
		overrides.signature ??
		bytesToBase64url(
			await crypto.subtle.sign("Ed25519", privateKey, new TextEncoder().encode(canonical)),
		);

	return dispatch("http://localhost/", {
		method: "POST",
		headers: {
			"Content-Type": "application/json",
			"X-Timestamp": timestamp,
			"X-Signature": signature,
		},
		body: bodyText,
	});
}

const IncomingRequest = Request<unknown, IncomingRequestCfProperties>;

export async function dispatch(
	url: string,
	init?: RequestInit<IncomingRequestCfProperties>,
): Promise<Response> {
	return worker.fetch(new IncomingRequest(url, init), env);
}

export async function expectNoLink(slug: string) {
	const lookup = await dispatch(`http://localhost/${slug}`);
	expect(lookup.status).toBe(404);
}
