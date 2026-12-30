import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync, readdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";

test("restore an isolated PostgreSQL snapshot and verify tenant policy and unique indexes", async () => {
	const source = new PGlite();
	const orgId = crypto.randomUUID();
	const sql = "insert into location(org_id,name) values ($1,'Test')";
	let snapshot: Blob;
	try {
		const dir = "packages/database/migrations/";
		for (const f of readdirSync(dir)
			.filter((f) => f.endsWith(".sql"))
			.sort())
			await source.exec(readFileSync(dir + f, "utf8"));
		await source.query(
			"insert into organization(id,name) values ($1,'Sample')",
			[orgId],
		);
		await source.query(sql, [orgId]);
		await source.exec(
			"create role reader nologin;grant select on location to reader",
		);
		snapshot = await source.dumpDataDir();
		await source.query("update location set name='Later' where org_id=$1", [
			orgId,
		]);
	} finally {
		await source.close();
	}
	const restored = new PGlite({ loadDataDir: snapshot });
	try {
		assert.deepEqual((await restored.query("select name from location")).rows, [
			{ name: "Test" },
		]);
		await assert.rejects(restored.query(sql, [orgId]), { code: "23505" });
		await restored.exec("set role reader");
		assert.equal(
			(await restored.query("select name from location")).rows.length,
			0,
		);
		await restored.transaction(async (tx) => {
			await tx.query("select set_config('rytmo.org_id',$1,true)", [orgId]);
			assert.equal(
				(await tx.query("select name from location")).rows.length,
				1,
			);
		});
		assert.equal(
			(await restored.query("select name from location")).rows.length,
			0,
		);
	} finally {
		await restored.close();
	}
});
