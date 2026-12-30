import { apiUrl } from "@rytmo/contracts";
import type { NextRequest } from "next/server";
async function route(req: NextRequest) {
	const base = apiUrl.safeParse(process.env.API_URL);
	if (!base.success)
		return Response.json(
			{ error: { code: "NOT_CONFIGURED" } },
			{ status: 503 },
		);
	const path = req.nextUrl.pathname;
	if (!/^\/api\/(auth|v1)\/[a-zA-Z0-9_/-]+$/.test(path))
		return new Response(null, { status: 404 });
	const headers = new Headers();
	for (const key of [
		"origin",
		"content-type",
		"cookie",
		"user-agent",
		"accept",
	]) {
		const value = req.headers.get(key);
		if (value) headers.set(key, value);
	}
	if (
		req.method === "POST" &&
		(!process.env.APP_ORIGIN ||
			headers.get("origin") !== process.env.APP_ORIGIN)
	)
		return new Response(null, { status: 403 });
	if (Number(req.headers.get("content-length")) > 512000)
		return new Response(null, { status: 413 });
	try {
		const upstream = await fetch(
			new URL(path + req.nextUrl.search, base.data),
			{
				method: req.method,
				headers,
				body: req.method === "POST" ? await req.arrayBuffer() : undefined,
				redirect: "manual",
				cache: "no-store",
				signal: AbortSignal.timeout(15000),
			},
		);
		const out = new Headers({
			"cache-control": "private, no-store",
			"x-content-type-options": "nosniff",
		});
		for (const key of ["content-type", "x-request-id", "retry-after"]) {
			const value = upstream.headers.get(key);
			if (value) out.set(key, value);
		}
		const redirect = upstream.headers.get("location");
		if (redirect) {
			const target = new URL(
				redirect,
				process.env.APP_ORIGIN ?? req.nextUrl.origin,
			);
			if (target.origin !== process.env.APP_ORIGIN)
				return new Response(null, { status: 403 });
			out.set("location", target.href);
		}
		for (const cookie of upstream.headers.getSetCookie())
			out.append("set-cookie", cookie);
		return new Response(upstream.body, {
			status: upstream.status,
			headers: out,
		});
	} catch {
		return Response.json({ error: { code: "UNAVAILABLE" } }, { status: 503 });
	}
}
export const GET = route;
export const POST = route;
