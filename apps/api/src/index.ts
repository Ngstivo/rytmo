import { workspace } from "./workspace";
import type { Settings, Service } from "./identity";
import { storageReady, type PrivateBucket } from "./storage";
import { Hono } from "hono";
import { probe } from "@rytmo/database";
import type { Status } from "@rytmo/contracts";
export function createApi(
	check = probe,
	log = (event: object) => console.log(JSON.stringify(event)),
	factory?: (s: Settings) => Service | null,
) {
	const app = new Hono<{
		Bindings: Settings & { DATABASE_URL?: string; DOCUMENTS?: PrivateBucket };
		Variables: { requestId: string };
	}>();
	app.use("*", async (c, next) => {
		const start = Date.now();
		const id = crypto.randomUUID();
		c.set("requestId", id);
		c.header("X-Request-ID", id);
		c.header("Cache-Control", "no-store");
		await next();
		log({
			requestId: id,
			route: ["/health", "/ready", "/ready/storage"].includes(c.req.path)
				? c.req.path
				: "unknown",
			status: c.res.status,
			durationMs: Date.now() - start,
		});
	});
	app.onError((_, c) =>
		c.json(
			{ error: { code: "INTERNAL_ERROR" }, requestId: c.get("requestId") },
			500,
		),
	);
	app.notFound((c) =>
		c.json(
			{ error: { code: "NOT_FOUND" }, requestId: c.get("requestId") },
			404,
		),
	);
	app.on("GET", ["/health", "/api/health"], (c) =>
		c.json({
			data: { status: "alive" },
			requestId: c.get("requestId"),
		} satisfies Status),
	);
	app.get("/ready", async (c) => {
		const requestId = c.get("requestId");
		if (!(await check(c.env?.DATABASE_URL).catch(() => false)))
			return c.json({ error: { code: "UNAVAILABLE" }, requestId }, 503);
		return c.json({ data: { status: "ready" }, requestId } satisfies Status);
	});
	app.get("/ready/storage", async (c) => {
		const requestId = c.get("requestId");
		if (!(await storageReady(c.env?.DOCUMENTS)))
			return c.json({ error: { code: "UNAVAILABLE" }, requestId }, 503);
		return c.json({ data: { status: "ready" }, requestId } satisfies Status);
	});
	app.route("/api", workspace(factory));
	return app;
}
export default createApi();
