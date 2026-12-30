import { getPlatformProxy } from "wrangler";
import { strict as assert } from "node:assert";
import { documentStore, type PrivateBucket } from "../src/storage";
import app from "../src/index";
const proxy = await getPlatformProxy<{ DOCUMENTS: PrivateBucket }>({
	configPath: "apps/api/wrangler.json",
	environment: "storage",
	persist: false,
});
try {
	const store = documentStore(proxy.env.DOCUMENTS, crypto.randomUUID());
	const id = crypto.randomUUID();
	const body = new TextEncoder().encode("local test").buffer;
	await store.write(id, body);
	assert.deepEqual(await store.read(id), body);
	assert.equal(
		(await app.request("/ready/storage", {}, proxy.env)).status,
		200,
	);
	console.log("Local R2 round trip passed");
} finally {
	await proxy.dispose();
}
