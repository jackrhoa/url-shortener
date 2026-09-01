import { sign, type KeyObject } from "node:crypto";
import { buildCanonical } from "../shared/canonical.ts";
import { sha256Hex } from "../shared/hash.ts";

export interface SignedRequest {
	requestUrl: string;
	init: RequestInit;
}

export async function buildSignedRequest(
	baseUrl: string,
	method: string,
	path: string,
	payload: unknown | undefined,
	timestamp: string,
	privateKey: KeyObject,
	token: string,
): Promise<SignedRequest> {
	const bodyText = payload === undefined ? "" : JSON.stringify(payload);
	const bodyHash = await sha256Hex(bodyText);
	const canonical = buildCanonical(timestamp, method, path, bodyHash);
	const signature = sign(null, Buffer.from(canonical), privateKey).toString("base64url");

	return {
		requestUrl: `${baseUrl}${path}`,
		init: {
			method,
			body: payload === undefined ? undefined: bodyText,
			headers: {
				"Authorization": `${token}`,
				"Content-Type": "application/json",
				"X-Timestamp": timestamp,
				"X-Signature": signature,
			},
		}
	};
}
