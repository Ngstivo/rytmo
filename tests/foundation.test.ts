import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { createApi } from "../apps/api/src/index";
import { status, databaseUrl, apiUrl } from "../packages/contracts/index";
test("config rejects insecure origins", () => {
	assert.equal(
		databaseUrl.safeParse("postgres://example.org/db").success,
		false,
	);
	assert.equal(apiUrl.safeParse("http://example.org").success, false);
	assert.equal(
		databaseUrl.safeParse("postgresql://example.org/db?sslmode=require")
			.success,
		true,
	);
});
test("routing, request correlation and redaction", async () => {
	const events: object[] = [];
	const app = createApi(
		async () => {
			throw Error("SECRET");
		},
		(e) => events.push(e),
	);
	const res = await app.request("/health");
	assert.equal(
		status.parse(await res.json()).requestId,
		res.headers.get("x-request-id"),
	);
	for (const [path, code] of [
		["/ready", 503],
		["/SECRET", 404],
	] as const) {
		const response = await app.request(`${path}?token=SECRET`);
		assert.equal(response.status, code);
		assert.doesNotMatch(await response.text(), /SECRET/);
	}
	assert.equal(events.length, 3);
	assert.doesNotMatch(JSON.stringify(events), /SECRET/);
	assert.equal((await createApi().request("/ready")).status, 503);
});
test("apply migration and check readiness", async () => {
	const db = new PGlite();
	try {
		const dir = "packages/database/migrations/";
		for (const file of readdirSync(dir)
			.filter((f) => f.endsWith(".sql"))
			.sort())
			await db.exec(readFileSync(dir + file, "utf8"));
		const app = createApi(
			async () =>
				(
					await db.query(
						"SELECT name FROM schema_capabilities WHERE name='foundation'",
					)
				).rows.length === 1,
		);
		assert.equal((await app.request("/ready")).status, 200);
		await assert.rejects(
			db.exec("INSERT INTO schema_capabilities(name) VALUES ('foundation')"),
		);
	} finally {
		await db.close();
	}
});
