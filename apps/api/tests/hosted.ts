import assert from "node:assert/strict";
import { getPlatformProxy } from "wrangler";
const proxy = await getPlatformProxy<{
	API: { fetch: (url: string, options?: RequestInit) => Promise<Response> };
}>({
	configPath: "apps/api/tests/private.json",
	persist: false,
	remoteBindings: true,
});
try {
	const origin = "https://localhost:3000";
	for (const [path, status] of [
		["/health", 200],
		["/ready", 200],
		["/api/v1/me", 401],
		["/api/auth/ok", 200],
	] as const) {
		const r = await proxy.env.API.fetch(origin + path);
		assert.equal(r.status, status, path);
		console.log(path, r.status);
	}
	if (process.env.RYTMO_SYNTHETIC_SIGNUP === "1") {
		const res = await proxy.env.API.fetch(`${origin}/api/auth/sign-up/email`, {
			method: "POST",
			headers: { origin, "content-type": "application/json" },
			body: JSON.stringify({
				name: "Integration Check",
				email: `check-${crypto.randomUUID()}@example.invalid`,
				password: crypto.randomUUID(),
				callbackURL: `${origin}/workspace`,
			}),
		});
		assert.equal(res.status, 200);
		const body = (await res.json()) as {
			user: { id: string; emailVerified: boolean };
		};
		assert(body.user.id && !body.user.emailVerified);
		console.log("Synthetic registration accepted");
	}
} finally {
	await proxy.dispose();
}
