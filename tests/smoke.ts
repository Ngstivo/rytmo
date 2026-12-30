import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import { drizzle } from "../packages/database/test-db";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";
import { createApi } from "../apps/api/src/index";

async function smoke() {
	const pg = new PGlite();
	const dir = "packages/database/migrations/";
	for (const f of readdirSync(dir)
		.filter((f) => f.endsWith(".sql"))
		.sort())
		await pg.exec(readFileSync(dir + f, "utf8"));
	const db = drizzle(pg);
	const origin = "http://127.0.0.1:34107";
	const secret = crypto.randomUUID() + crypto.randomUUID();
	let verify = "";
	const api = createApi(
		async () => false,
		() => {},
		() => ({
			db,
			origin,
			secret,
			mail: async (_, __, url) => {
				verify = url;
			},
			close: async () => {},
		}),
	);
	const server = createServer(async (req, res) => {
		const chunks: Buffer[] = [];
		for await (const chunk of req) chunks.push(chunk);
		const response = await api.request(origin + (req.url ?? "/"), {
			method: req.method,
			headers: {
				"content-type": "application/json",
				cookie: req.headers.cookie ?? "",
				origin: req.headers.origin ?? "",
				"cf-connecting-ip": "192.0.2.1",
			},
			body: chunks.length ? Buffer.concat(chunks) : undefined,
		});
		for (const [key, value] of response.headers)
			if (key !== "set-cookie") res.setHeader(key, value);
		res.setHeader("set-cookie", response.headers.getSetCookie());
		res.writeHead(response.status, { "Content-Type": "application/json" });
		res.end(await response.text());
	});
	server.listen(0, "127.0.0.1");
	await once(server, "listening");
	const address = server.address();
	assert(address && typeof address !== "string");
	const web = spawn(
		process.execPath,
		[
			"node_modules/next/dist/bin/next",
			"start",
			"-H",
			"127.0.0.1",
			"-p",
			"34107",
		],
		{
			cwd: "apps/web",
			stdio: "inherit",
			windowsHide: true,
			env: {
				...process.env,
				APP_ORIGIN: origin,
				API_URL: `http://127.0.0.1:${address.port}`,
			},
		},
	);
	try {
		for (const [language, title, alive, missing] of [
			["pl", "Stan usług", "Działa", "Brak połączenia"],
			["en", "Service status", "Available", "Unavailable"],
		]) {
			let response: Response | undefined;
			for (let attempt = 0; attempt < 90 && !response; attempt++) {
				assert.equal(web.exitCode, null);
				response = await fetch("http://127.0.0.1:34107", {
					headers: { cookie: language === "en" ? "language=en" : "" },
					signal: AbortSignal.timeout(15000),
				}).catch(() => undefined);
				if (!response) await delay(500);
			}
			assert.equal(response?.status, 200);
			assert(response);
			const body = await response.text();
			for (const value of [title, alive, missing, `lang="${language}"`])
				assert(body.includes(value), value);
			const workspace = await fetch(`${origin}/workspace`, {
				headers: { cookie: `language=${language}` },
			});
			assert.equal(workspace.status, 200);
			assert.equal(workspace.headers.get("x-frame-options"), "DENY");
			const markup = await workspace.text();
			assert(
				markup.includes(
					language === "en" ? "Restaurant workspace" : "Panel restauracji",
				),
			);
			console.log(language, "passed");
		}
		const post = (path: string, body: unknown, cookie = "") =>
			fetch(`${origin}/api/${path}`, {
				method: "POST",
				headers: { origin, cookie, "content-type": "application/json" },
				body: JSON.stringify(body),
			});
		const credentials = {
			email: "smoke@example.org",
			password: crypto.randomUUID(),
		};
		const signUp = await post("auth/sign-up/email", {
			...credentials,
			name: "Test",
			callbackURL: `${origin}/workspace`,
		});
		assert.equal(signUp.status, 200);
		assert(verify);
		assert.equal(new URL(verify).origin, origin);
		const confirmed = await fetch(verify, { redirect: "manual" });
		console.log("verification status", confirmed.status);
		assert([200, 302].includes(confirmed.status));
		const signed = await post("auth/sign-in/email", credentials);
		assert.equal(signed.status, 200);
		const cookie = signed.headers
			.getSetCookie()
			.map((s) => s.split(";")[0])
			.join("; ");
		assert(cookie);
		const group = await post(
			"v1/organizations",
			{ name: "Smoke test" },
			cookie,
		);
		assert.equal(group.status, 201);
		const info = await fetch(`${origin}/api/v1/me`, { headers: { cookie } });
		assert.equal(info.status, 200);
		assert.equal((await info.json()).data.groups[0].name, "Smoke test");
		console.log("Next → Hono → Postgres session and organization passed");
	} finally {
		web.kill();
		server.close();
		await pg.close();
	}
}
smoke().catch((error) => {
	console.error(error);
	process.exitCode = 1;
});
