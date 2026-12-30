import { tenant, receiveBilling, entitlement } from "./billing";
import { brief, location } from "../../../packages/database/schema";
import { summarize } from "./advice";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { and, eq, desc, sql } from "../../../packages/database/orm";
import { z } from "zod";
import {
	organization,
	membership,
	invite,
	audit,
	employee,
	user,
} from "../../../packages/database/schema";
import {
	connect,
	identity,
	type Settings,
	type Service,
	type DB,
} from "./identity";
import { operations, readWorkspace } from "./workforce";

import { label, Rejection } from "./validation";
type Env = {
	Bindings: Settings;
	Variables: {
		requestId: string;
		service: Service;
		actor: { id: string; email: string; name: string };
	};
};
export function workspace(factory: (s: Settings) => Service | null = connect) {
	const api = new Hono<Env>();
	api.use(
		"*",
		bodyLimit({
			maxSize: 512000,
			onError: (c) =>
				c.json(
					{ error: { code: "BODY_LIMIT" }, requestId: c.get("requestId") },
					413,
				),
		}),
	);
	api.use("*", async (c, next) => {
		const service = factory(c.env ?? {});
		if (!service)
			return c.json(
				{ error: { code: "NOT_CONFIGURED" }, requestId: c.get("requestId") },
				503,
			);
		c.set("service", service);
		try {
			if (c.req.path === "/api/v1/billing/events" && c.req.method === "POST") {
				if (!c.env?.BILLING_SECRET)
					return c.json({ error: { code: "UNAVAILABLE" } }, 503);
				const applied = await receiveBilling(
					service.db,
					await c.req.text(),
					c.req.header("x-signature") ?? "",
					c.req.header("x-timestamp") ?? "",
					c.env.BILLING_SECRET,
				);
				return c.json({ data: { applied }, requestId: c.get("requestId") });
			}
			if (
				c.req.method !== "GET" &&
				(c.req.header("origin") !== service.origin ||
					c.req.header("content-type")?.split(";")[0] !== "application/json")
			)
				return c.json(
					{ error: { code: "ORIGIN" }, requestId: c.get("requestId") },
					403,
				);
			if (
				c.env?.TEST_INBOX === "synthetic-only" &&
				c.req.method === "POST" &&
				c.req.path.startsWith("/api/auth/")
			) {
				const body = (await c.req.raw.clone().json()) as { email?: unknown };
				if (
					body.email !== undefined &&
					(typeof body.email !== "string" ||
						!/^[a-z0-9-]+@example\.invalid$/.test(body.email))
				)
					return c.json({ error: { code: "SYNTHETIC_ONLY" } }, 403);
			}
			const auth = identity(service);
			if (c.req.path.startsWith("/api/auth/"))
				return await auth.handler(c.req.raw);
			const current = await auth.api.getSession({ headers: c.req.raw.headers });
			if (!current?.user.emailVerified)
				return c.json(
					{ error: { code: "UNAUTHORIZED" }, requestId: c.get("requestId") },
					401,
				);
			c.set("actor", current.user);
			await next();
		} finally {
			await service.close();
		}
	});
	api.onError((err, c) => {
		const requestId = c.get("requestId");
		if (err instanceof Rejection)
			return c.json({ error: { code: err.code }, requestId }, err.status);
		if (err instanceof z.ZodError || err instanceof SyntaxError)
			return c.json({ error: { code: "INVALID" }, requestId }, 400);
		const cause = err.cause as { code?: string } | undefined;
		if (cause?.code === "23505")
			return c.json({ error: { code: "DUPLICATE" }, requestId }, 409);
		return c.json({ error: { code: "INTERNAL_ERROR" }, requestId }, 500);
	});
	api.get("/v1/me", async (c) => {
		const { id, email, name } = c.get("actor");
		const db = c.get("service").db;
		const groups = await db
			.select({
				id: organization.id,
				name: organization.name,
				role: membership.role,
			})
			.from(membership)
			.innerJoin(organization, eq(organization.id, membership.orgId))
			.where(eq(membership.userId, id));
		const invitations = await db
			.select({ id: invite.id, name: organization.name, role: invite.role })
			.from(invite)
			.innerJoin(organization, eq(organization.id, invite.orgId))
			.where(and(eq(invite.email, email), sql`${invite.expiresAt}>now()`));
		return c.json({
			data: { name, email, groups, invitations },
			requestId: c.get("requestId"),
		});
	});
	api.post("/v1/organizations", async (c) => {
		const actor = c.get("actor").id;
		const input = z
			.strictObject({
				name: label,
				language: z.enum(["pl", "en"]).default("pl"),
			})
			.parse(await c.req.json());
		const data = await c.get("service").db.transaction(async (tx) => {
			const [org] = await tx.insert(organization).values(input).returning();
			await tenant(tx, org.id);
			await tx
				.insert(membership)
				.values({ orgId: org.id, userId: actor, role: "owner" });
			await tx
				.insert(audit)
				.values({ orgId: org.id, actor, action: "create", target: org.id });
			return org;
		});
		return c.json({ data, requestId: c.get("requestId") }, 201);
	});
	api.post("/v1/invitations/:id/accept", async (c) => {
		const actor = c.get("actor");
		const id = z.uuid().parse(c.req.param("id"));
		const data = await c.get("service").db.transaction(async (tx) => {
			const [row] = await tx
				.delete(invite)
				.where(
					and(
						eq(invite.id, id),
						eq(invite.email, actor.email),
						sql`${invite.expiresAt}>now()`,
					),
				)
				.returning();
			if (!row) throw new Rejection("NOT_FOUND", 404);
			const { orgId, role } = row;
			await tenant(tx, orgId);
			await tx.insert(membership).values({ orgId, userId: actor.id, role });
			await tx
				.update(employee)
				.set({ userId: actor.id })
				.where(and(eq(employee.orgId, orgId), eq(employee.email, actor.email)));
			await tx
				.insert(audit)
				.values({ orgId, actor: actor.id, action: "join", target: id });
			return { orgId };
		});
		return c.json({ data, requestId: c.get("requestId") });
	});
	api.on(["GET", "POST"], "/v1/organizations/:id/workspace", async (c) => {
		const orgId = z.uuid().parse(c.req.param("id"));
		const actor = c.get("actor").id;
		const input =
			c.req.method === "POST"
				? z
						.object({ action: z.string(), payload: z.unknown() })
						.strict()
						.parse(await c.req.json())
				: null;
		const service = c.get("service");
		const data = await service.db.transaction(async (tx) => {
			// Serialize writes per organization, including role changes and interval checks.
			const [org] = await tx
				.select()
				.from(organization)
				.where(eq(organization.id, orgId))
				.for(input ? "update" : "share");
			const [member] = await tx
				.select()
				.from(membership)
				.where(and(eq(membership.orgId, orgId), eq(membership.userId, actor)));
			if (!member || !org) throw new Rejection("FORBIDDEN", 403);
			const { role } = member;
			await tenant(tx, orgId);
			const limits = await entitlement(tx, orgId);
			if (!input) {
				const members =
					role === "owner"
						? await tx
								.select({ id: user.id, name: user.name, role: membership.role })
								.from(membership)
								.innerJoin(user, eq(user.id, membership.userId))
								.where(eq(membership.orgId, orgId))
						: [];
				const history = ["owner", "auditor"].includes(role)
					? await tx
							.select()
							.from(audit)
							.where(eq(audit.orgId, orgId))
							.orderBy(desc(audit.at))
							.limit(50)
					: [];
				return {
					org,
					role,
					members,
					history,
					limits,
					briefs: ["owner", "admin"].includes(role)
						? await tx
								.select()
								.from(brief)
								.where(eq(brief.orgId, orgId))
								.orderBy(desc(brief.createdAt))
								.limit(10)
						: [],
					...(await readWorkspace(tx, org, role, actor)),
				};
			}
			const { action, payload } = input;
			let target: string;
			if (action === "brief") {
				if (!["owner", "admin"].includes(role))
					throw new Rejection("FORBIDDEN", 403);
				const state = await readWorkspace(tx, org, role, actor);
				if (state.access !== "finance") throw new Rejection("FORBIDDEN", 403);
				const inputs = {
					pendingApprovals: state.hours.filter((h) => h.end && !h.approved)
						.length,
					drafts: state.shifts.filter((s) => !s.published).length,
					unpriced: state.branches.reduce((n, b) => n + b.unpriced, 0),
					missingSales: state.branches.filter((b) => !b.transactions).length,
				};
				const output = await summarize(
					inputs,
					org.language,
					limits.brief ? c.env?.AI_ENDPOINT : undefined,
					c.env?.AI_TOKEN,
				);
				target = (
					await tx
						.insert(brief)
						.values({ orgId, author: actor, inputs, ...output })
						.returning()
				)[0].id;
			} else if (action === "invite" || action === "revoke") {
				if (role !== "owner") throw new Rejection("FORBIDDEN", 403);
				if (action === "invite") {
					const values = z
						.strictObject({
							email: z.email().toLowerCase(),
							role: z.enum([
								"admin",
								"hr",
								"employee",
								"accountant",
								"auditor",
							]),
						})
						.parse(payload);
					const [exists] = await tx
						.select()
						.from(user)
						.innerJoin(membership, eq(membership.userId, user.id))
						.where(
							and(eq(user.email, values.email), eq(membership.orgId, orgId)),
						);
					if (exists) throw new Rejection("DUPLICATE", 409);
					const expiresAt = new Date(Date.now() + 7 * 86400000);
					const [entry] = await tx
						.insert(invite)
						.values({ orgId, ...values, expiresAt })
						.onConflictDoUpdate({
							target: [invite.orgId, invite.email],
							set: { role: values.role, expiresAt },
						})
						.returning();
					target = entry.id;
				} else {
					const { id } = z.strictObject({ id: label }).parse(payload);
					const [removed] = await tx
						.delete(membership)
						.where(
							and(
								eq(membership.orgId, orgId),
								eq(membership.userId, id),
								sql`${membership.role}<>'owner'`,
							),
						)
						.returning();
					if (!removed) throw new Rejection("NOT_FOUND", 404);
					await tx
						.update(employee)
						.set({ userId: null })
						.where(and(eq(employee.orgId, orgId), eq(employee.userId, id)));
					target = id;
				}
			} else {
				if (action === "employee" || action === "location") {
					if (
						!["owner", "admin"].includes(role) &&
						!(role === "hr" && action === "employee")
					)
						throw new Rejection("FORBIDDEN", 403);
					const table = action === "employee" ? employee : location;
					const max =
						action === "employee" ? limits.employees : limits.locations;
					if (
						(
							await tx
								.select({ id: table.id })
								.from(table)
								.where(eq(table.orgId, orgId))
								.limit(max)
						).length >= max
					)
						throw new Rejection("LIMIT", 409);
				}
				target = await operations(tx, org, role, actor, action, payload);
			}
			await tx.insert(audit).values({ orgId, actor, action, target });
			return { id: target };
		});
		return c.json({ data, requestId: c.get("requestId") });
	});
	return api;
}
export type Store = DB;
