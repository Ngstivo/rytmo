import assert from "node:assert/strict";
import test from "node:test";
import { documentStore } from "../apps/api/src/storage";
import { createApi } from "../apps/api/src/index";
test("private storage separates tenant keys and rejects path segments", async () => {
	const data = new Map<string, ArrayBuffer>();
	const bucket = {
		head: async () => null,
		put: async (k: string, v: ArrayBuffer) => data.set(k, v),
		get: async (k: string) => {
			const value = data.get(k);
			return value ? { arrayBuffer: async () => value } : null;
		},
	};
	const a = documentStore(bucket, crypto.randomUUID());
	const b = documentStore(bucket, crypto.randomUUID());
	const id = crypto.randomUUID();
	const body = new ArrayBuffer(8);
	await a.write(id, body);
	assert.equal(await a.read(id), body);
	assert.equal(await b.read(id), null);
	await assert.rejects(a.read("../other"));
	const app = createApi();
	assert.equal(
		(await app.request("/ready/storage", {}, { DOCUMENTS: bucket })).status,
		200,
	);
	assert.equal((await app.request("/ready/storage")).status, 503);
	const failure = await app.request(
		"/ready/storage",
		{},
		{
			DOCUMENTS: {
				...bucket,
				head: async () => {
					throw Error("SECRET");
				},
			},
		},
	);
	assert.equal(failure.status, 503);
	assert.doesNotMatch(await failure.text(), /SECRET/);
});
