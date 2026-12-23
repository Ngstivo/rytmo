import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";
import { createApi } from "../apps/api/src/index";

async function smoke() {
	const api = createApi(async () => false);
	const server = createServer(async (req, res) => {
		const response = await api.request(req.url ?? "/");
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
			env: { ...process.env, API_URL: `http://127.0.0.1:${address.port}` },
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
			console.log(language, "passed");
		}
	} finally {
		web.kill();
		server.close();
	}
}
smoke().catch((error) => {
	console.error(error);
	process.exitCode = 1;
});
