import { createHmac } from "node:crypto";
import { receiveBilling, tenant, entitlement } from "../apps/api/src/billing";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "../packages/database/test-db";
import { createApi } from "../apps/api/src/index";
import { metrics } from "../apps/api/src/intelligence";

test("Warsaw spring transition, zero revenue and missing contract", () => {
	const hours = [
		{
			employeeId: "a",
			start: new Date("2026-03-29T01:00+01:00"),
			end: new Date("2026-03-29T04:00+02:00"),
			breakMinutes: 15,
			approved: true,
		},
	];
	const result = metrics(
		[],
		hours,
		[{ employeeId: "a", start: "2026-03-29", end: null, hourlyGrosz: 4000 }],
		"Europe/Warsaw",
	);
	assert.equal(result.labourGrosz, 7000);
	assert.equal(result.share, null);
	assert.equal(metrics([], hours, [], "Europe/Warsaw").labourGrosz, null);
});
test("real registration, verified sessions, cross-tenant denials and restaurant workflow", async () => {
	const pg = new PGlite();
	try {
		const dir = "packages/database/migrations/";
		for (const f of readdirSync(dir)
			.filter((f) => f.endsWith(".sql"))
			.sort())
			await pg.exec(readFileSync(dir + f, "utf8"));
		const inbox = new Map<string, string>();
		const origin = "https://test.example";
		const db = drizzle(pg);
		const secret = crypto.randomUUID() + crypto.randomUUID();
		const app = createApi(
			async () => true,
			() => {},
			() => ({
				db,
				secret,
				origin,
				close: async () => {},
				mail: async (email, _subject, url) => {
					inbox.set(email, url);
				},
			}),
		);
		async function request(
			path: string,
			cookie = "",
			payload?: unknown,
			expected = 200,
		) {
			const res = await app.request(`${origin}/api/${path}`, {
				method: payload ? "POST" : "GET",
				headers: {
					origin,
					cookie,
					"content-type": "application/json",
					"cf-connecting-ip": "192.0.2.1",
				},
				body: payload ? JSON.stringify(payload) : undefined,
			});
			const json = (await res.json()) as {
				data: {
					id: string;
					employees: unknown[];
					branches: { revenueGrosz: number }[];
					shifts: unknown[];
					invitations: { id: string }[];
					members: { id: string; role: string }[];
				};
				error?: { code: string };
				code?: string;
			};
			assert.equal(
				res.status,
				expected,
				`${path} ${json.error?.code ?? json.code ?? ""} ${res.status}`,
			);
			return {
				data: json.data,
				cookie: res.headers.get("set-cookie")?.split(";")[0] ?? "",
			};
		}
		async function register(email: string) {
			const credentials = { email, password: crypto.randomUUID() };
			await request("auth/sign-up/email", "", {
				...credentials,
				name: "Test person",
			});
			const link = inbox.get(email);
			assert(link);
			const verified = await app.request(link);
			assert([200, 302].includes(verified.status));
			const { cookie } = await request("auth/sign-in/email", "", credentials);
			assert(cookie);
			return cookie;
		}
		const a = await register("a@example.org"),
			b = await register("b@example.org");
		const org = (
			await request("v1/organizations", a, { name: "Kitchen A" }, 201)
		).data.id;
		const other = (
			await request("v1/organizations", b, { name: "Kitchen B" }, 201)
		).data.id;
		const path = `v1/organizations/${org}/workspace`;
		const command = async (
			action: string,
			payload: unknown,
			expected = 200,
			cookie = a,
		) => (await request(path, cookie, { action, payload }, expected)).data?.id;
		await request(path, b, undefined, 403);
		await request(path, "", undefined, 401);
		const denied = await app.request(`${origin}/api/${path}`, {
			method: "POST",
			headers: {
				origin: "https://other.example",
				cookie: a,
				"content-type": "application/json",
			},
			body: "{}",
		});
		assert.equal(denied.status, 403);
		const locationId = await command("location", { name: "Main" });
		const employeeId = await command("employee", {
			name: "Cook",
			email: "b@example.org",
			position: "Chef",
			locationId,
		});
		await assert.rejects(
			pg.query(
				"insert into shift (org_id,employee_id,starts_at,ends_at) values ($1,$2,now(),now()+interval '1 hour')",
				[other, employeeId],
			),
		);
		await command("contract", {
			employeeId,
			kind: "hourly",
			start: "2020-01-01",
			end: null,
			hourlyGrosz: 4000,
		});
		await command("invite", { email: "b@example.org", role: "employee" });
		const invitation = (await request("v1/me", b)).data.invitations[0].id;
		const accept = `v1/invitations/${invitation}/accept`;
		await request(accept, a, {}, 404);
		await request(accept, b, {});
		await request(accept, b, {}, 404);
		await command("location", { name: "No" }, 403, b);
		const span = {
			employeeId,
			start: "2090-01-03T22:00:00+01:00",
			end: "2090-01-04T06:00:00+01:00",
		};
		const id = await command("shift", span);
		await command("shift", span, 409);
		assert.equal((await request(path, b)).data.shifts.length, 0);
		await command("publish", { id });
		assert.equal((await request(path, b)).data.shifts.length, 1);
		const offer = await command("offer", { id }, 200, b);
		await command("claim", { id: offer }, 403, b);
		await command("rejectCover", { id: offer });
		const blocked = {
			employeeId,
			start: "2089-01-01T10:00:00Z",
			end: "2089-01-01T12:00:00Z",
		};
		await command("unavailable", blocked, 200, b);
		await command("shift", blocked, 409);
		await command("clockIn", { employeeId }, 200, b);
		await command("clockIn", { employeeId }, 409, b);
		const clock = await command(
			"clockOut",
			{ employeeId, breakMinutes: 0 },
			200,
			b,
		);
		await command("approve", { id: clock });
		const leave = await command("absence", span, 200, b);
		await command("decideLeave", { id: leave, status: "approved" }, 409);
		const batch = {
			locationId,
			rows: [
				{ externalId: "a", currency: "PLN", grossGrosz: 5400, at: span.start },
			],
		};
		await command("sales", batch);
		await command("sales", batch, 409);
		await command("scenario", {
			name: "Plan",
			minutes: 100,
			rateGrosz: 2000,
			revenueGrosz: 9000,
		});
		await command("brief", {});
		await command("brief", {}, 403, b);
		const state = (await request(path, a)).data;
		assert.equal(state.branches[0].revenueGrosz, 5400);
		assert(!("branches" in (await request(path, b)).data));
		await command("location", { name: "Second" }, 409);
		const billingKey = crypto.randomUUID();
		const ts = String(Math.floor(Date.now() / 1000));
		function event(revision: number) {
			const body = JSON.stringify({
				orgId: org,
				id: `test-${revision}`,
				revision,
				plan: "group",
				status: "active",
				validUntil: "2099-01-01T00:00:00Z",
			});
			const sig = createHmac("sha256", billingKey)
				.update(`${ts}.${body}`)
				.digest("hex");
			return receiveBilling(db, body, sig, ts, billingKey);
		}
		await assert.rejects(
			receiveBilling(db, "{}", "0".repeat(64), ts, billingKey),
		);
		assert.equal(await event(2), true);
		assert.equal(await event(2), false);
		assert.equal(await event(1), false);
		assert.equal((await entitlement(db, org)).plan, "group");
		await command("location", { name: "Second" });
		await pg.exec(
			"CREATE ROLE limited NOLOGIN; GRANT SELECT, INSERT ON employee TO limited; SET ROLE limited",
		);
		try {
			assert.equal((await pg.query("SELECT id FROM employee")).rows.length, 0);
			await db.transaction(async (tx) => {
				await tenant(tx, other);
				assert.equal(
					(
						await tx
							.select()
							.from((await import("../packages/database/schema")).employee)
					).length,
					0,
				);
			});
			await db.transaction(async (tx) => {
				await tenant(tx, org);
				assert.equal(
					(
						await tx
							.select()
							.from((await import("../packages/database/schema")).employee)
					).length,
					1,
				);
			});
		} finally {
			await pg.exec("RESET ROLE");
		}
		const candidate = await register("candidate@example.org");
		await command("employee", {
			name: "Candidate",
			email: "candidate@example.org",
			position: "Chef",
			locationId,
		});
		await command("invite", {
			email: "candidate@example.org",
			role: "employee",
		});
		const candidateInvite = (await request("v1/me", candidate)).data
			.invitations[0].id;
		await request(`v1/invitations/${candidateInvite}/accept`, candidate, {});
		const opening = await command("offer", { id }, 200, b);
		await command("claim", { id: opening }, 200, candidate);
		await command("approveCover", { id: opening }, 403, candidate);
		await command("approveCover", { id: opening });
		assert.equal((await request(path, candidate)).data.shifts.length, 1);
		assert.equal((await request(path, b)).data.shifts.length, 0);
		await command("revoke", {
			id: state.members.find((m) => m.role === "employee")?.id,
		});
		await request(path, b, undefined, 403);
		await request("auth/request-password-reset", "", {
			email: "b@example.org",
			redirectTo: `${origin}/workspace`,
		});
		const reset = inbox.get("b@example.org");
		assert(reset);
		const token = new URL(reset).pathname.split("/").pop();
		await request("auth/reset-password", "", {
			token,
			newPassword: crypto.randomUUID(),
		});
		await request("v1/me", b, undefined, 401);
		await request("auth/update-user", a, { name: "Updated" });
		await request("auth/revoke-other-sessions", a, {});
		await request("auth/sign-out", a, {});
		await request(path, a, undefined, 401);
	} finally {
		await pg.close();
	}
});
