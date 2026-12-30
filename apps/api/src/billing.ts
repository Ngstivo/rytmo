import { z } from "zod";
import { eq, sql } from "../../../packages/database/orm";
import { subscription, billingEvent } from "../../../packages/database/schema";
import type { DB } from "./identity";
import { Rejection } from "./validation";
export const plans = {
	starter: { employees: 15, locations: 1, brief: false },
	group: { employees: 250, locations: 20, brief: true },
};
export async function tenant(db: DB, id: string) {
	await db.execute(sql`select set_config('rytmo.org_id',${id},true)`);
}
export async function entitlement(db: DB, orgId: string) {
	const [row] = await db
		.select()
		.from(subscription)
		.where(eq(subscription.orgId, orgId));
	const valid =
		row &&
		["active", "trial"].includes(row.status) &&
		row.validUntil > new Date();
	const plan = valid && row.plan === "group" ? "group" : "starter";
	return {
		plan,
		status: row
			? valid
				? row.status
				: row.status === "cancelled"
					? "cancelled"
					: "expired"
			: "free",
		...plans[plan],
	};
}
const event = z.strictObject({
	id: z.string().min(1).max(128),
	orgId: z.uuid(),
	revision: z.int().min(1).max(2147483647),
	plan: z.enum(["starter", "group"]),
	status: z.enum(["trial", "active", "cancelled"]),
	validUntil: z.iso.datetime().transform((v) => new Date(v)),
});
export async function receiveBilling(
	db: DB,
	raw: string,
	signature: string,
	timestamp: string,
	key: string,
) {
	if (
		key.length < 32 ||
		!/^\d{10}$/.test(timestamp) ||
		Math.abs(Date.now() / 1000 - Number(timestamp)) > 300 ||
		!/^([a-f0-9]{2}){32}$/.test(signature)
	)
		throw new Rejection("SIGNATURE", 403);
	const encoder = new TextEncoder();
	const secret = await crypto.subtle.importKey(
		"raw",
		encoder.encode(key),
		{ name: "HMAC", hash: "SHA-256" },
		false,
		["verify"],
	);
	const bytes = Uint8Array.from(signature.match(/../g) ?? [], (s) =>
		Number.parseInt(s, 16),
	);
	if (
		!(await crypto.subtle.verify(
			"HMAC",
			secret,
			bytes,
			encoder.encode(`${timestamp}.${raw}`),
		))
	)
		throw new Rejection("SIGNATURE", 403);
	const { id, ...values } = event.parse(JSON.parse(raw));
	return db.transaction(async (tx) => {
		await tenant(tx, values.orgId);
		const inserted = await tx
			.insert(billingEvent)
			.values({
				orgId: values.orgId,
				externalId: id,
				revision: values.revision,
			})
			.onConflictDoNothing()
			.returning();
		if (!inserted.length) return false;
		const changed = await tx
			.insert(subscription)
			.values(values)
			.onConflictDoUpdate({
				target: subscription.orgId,
				set: values,
				setWhere: sql`${subscription.revision} < ${values.revision}`,
			})
			.returning();
		return changed.length === 1;
	});
}
