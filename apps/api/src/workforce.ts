import {
	and,
	eq,
	lt,
	gt,
	isNull,
	desc,
	inArray,
} from "../../../packages/database/orm";
import { z } from "zod";
import {
	employee,
	location,
	shift,
	attendance,
	absence,
	contract,
	sale,
	scenario,
	user,
	membership,
	type organization,
	coverage,
	availability,
} from "../../../packages/database/schema";
import type { DB } from "./identity";
import { label, Rejection } from "./validation";
import { metrics, simulate, localDay } from "./intelligence";
type Org = typeof organization.$inferSelect;
const instant = z.iso.datetime({ offset: true }).transform((s) => new Date(s));
const idInput = z.strictObject({ id: z.uuid() });
const employeeId = z.uuid();
const period = z.strictObject({ employeeId, start: instant, end: instant });
const admin = ["owner", "admin"];
const personnel = [...admin, "hr"];
const finance = [...admin, "accountant"];
const can = (roles: string[], role: string) => {
	if (!roles.includes(role)) throw new Rejection("FORBIDDEN", 403);
};
function required<T>(row: T | undefined) {
	if (!row) throw new Rejection("NOT_FOUND", 404);
	return row;
}
export async function operations(
	db: DB,
	org: Org,
	role: string,
	actor: string,
	action: string,
	payload: unknown,
): Promise<string> {
	const orgId = org.id;
	async function person(id: string) {
		const [p] = await db
			.select()
			.from(employee)
			.where(
				and(
					eq(employee.orgId, orgId),
					eq(employee.id, id),
					eq(employee.active, true),
				),
			);
		if (!p || (role === "employee" && p.userId !== actor))
			throw new Rejection("NOT_FOUND", 404);
		return p;
	}
	async function site(id: string) {
		const [row] = await db
			.select()
			.from(location)
			.where(and(eq(location.orgId, orgId), eq(location.id, id)));
		return required(row);
	}
	async function conflict(id: string, start: Date, end: Date) {
		const [row] = await db
			.select()
			.from(shift)
			.where(
				and(
					eq(shift.orgId, orgId),
					eq(shift.employeeId, id),
					lt(shift.start, end),
					gt(shift.end, start),
				),
			);
		const [leave] = await db
			.select()
			.from(absence)
			.where(
				and(
					eq(absence.orgId, orgId),
					eq(absence.employeeId, id),
					eq(absence.status, "approved"),
					lt(absence.start, end),
					gt(absence.end, start),
				),
			);
		const [blocked] = await db
			.select()
			.from(availability)
			.where(
				and(
					eq(availability.orgId, orgId),
					eq(availability.employeeId, id),
					lt(availability.start, end),
					gt(availability.end, start),
				),
			);
		if (row || leave || blocked) throw new Rejection("OVERLAP", 409);
	}
	switch (action) {
		case "unavailable": {
			can([...admin, "employee"], role);
			const v = period.parse(payload);
			await person(v.employeeId);
			if (v.end <= v.start) throw new Rejection("INVALID");
			await conflict(v.employeeId, v.start, v.end);
			return (
				await db
					.insert(availability)
					.values({ ...v, orgId })
					.returning()
			)[0].id;
		}
		case "offer": {
			can([...admin, "employee"], role);
			const { id } = idInput.parse(payload);
			const offered = required(
				(
					await db
						.select()
						.from(shift)
						.where(
							and(
								eq(shift.orgId, orgId),
								eq(shift.id, id),
								eq(shift.published, true),
								gt(shift.start, new Date()),
							),
						)
				)[0],
			);
			await person(offered.employeeId);
			return (
				await db
					.insert(coverage)
					.values({ orgId, shiftId: id, fromId: offered.employeeId })
					.returning()
			)[0].id;
		}
		case "claim":
		case "approveCover":
		case "rejectCover": {
			can(action === "claim" ? ["employee"] : admin, role);
			const { id } = idInput.parse(payload);
			const filter = and(
				eq(coverage.orgId, orgId),
				eq(coverage.id, id),
				eq(coverage.status, "pending"),
			);
			const offer = required(
				(await db.select().from(coverage).where(filter))[0],
			);
			if (action === "rejectCover") {
				await db.update(coverage).set({ status: "rejected" }).where(filter);
				return id;
			}
			const planned = required(
				(
					await db
						.select()
						.from(shift)
						.where(
							and(
								eq(shift.orgId, orgId),
								eq(shift.id, offer.shiftId),
								eq(shift.employeeId, offer.fromId),
								gt(shift.start, new Date()),
							),
						)
				)[0],
			);
			const original = required(
				(
					await db
						.select()
						.from(employee)
						.where(
							and(eq(employee.orgId, orgId), eq(employee.id, offer.fromId)),
						)
				)[0],
			);
			if (action === "claim" && offer.candidateId)
				throw new Rejection("CONFLICT", 409);
			const candidate = required(
				(
					await db
						.select()
						.from(employee)
						.where(
							and(
								eq(employee.orgId, orgId),
								eq(employee.active, true),
								action === "claim"
									? eq(employee.userId, actor)
									: eq(employee.id, required(offer.candidateId ?? undefined)),
							),
						)
				)[0],
			);
			if (
				candidate.id === original.id ||
				candidate.locationId !== original.locationId ||
				candidate.position !== original.position ||
				!original.skills.every((s) => candidate.skills.includes(s))
			)
				throw new Rejection("FORBIDDEN", 403);
			await conflict(candidate.id, planned.start, planned.end);
			if (action === "claim")
				await db
					.update(coverage)
					.set({ candidateId: candidate.id })
					.where(filter);
			else {
				await db
					.update(shift)
					.set({ employeeId: candidate.id })
					.where(and(eq(shift.orgId, orgId), eq(shift.id, planned.id)));
				await db.update(coverage).set({ status: "approved" }).where(filter);
			}
			return id;
		}
		case "location": {
			can(admin, role);
			const values = z.strictObject({ name: label }).parse(payload);
			return (
				await db
					.insert(location)
					.values({ orgId, ...values })
					.returning()
			)[0].id;
		}
		case "employee": {
			can(personnel, role);
			const values = z
				.strictObject({
					locationId: z.uuid(),
					name: label,
					position: label,
					email: z.email().toLowerCase(),
					skills: z.array(label).max(40).default([]),
				})
				.parse(payload);
			await site(values.locationId);
			const [linked] = await db
				.select({ id: user.id })
				.from(user)
				.innerJoin(membership, eq(membership.userId, user.id))
				.where(and(eq(user.email, values.email), eq(membership.orgId, orgId)));
			return (
				await db
					.insert(employee)
					.values({ ...values, orgId, userId: linked?.id })
					.returning()
			)[0].id;
		}
		case "contract": {
			can(personnel, role);
			const values = z
				.strictObject({
					employeeId,
					kind: label,
					start: z.iso.date(),
					end: z.iso.date().nullable(),
					hourlyGrosz: z.int().min(1).max(10000000),
				})
				.parse(payload);
			await person(values.employeeId);
			if (values.end && values.start > values.end)
				throw new Rejection("INVALID");
			const prior = await db
				.select()
				.from(contract)
				.where(
					and(
						eq(contract.orgId, orgId),
						eq(contract.employeeId, values.employeeId),
					),
				);
			if (
				prior.some(
					(c) =>
						(!values.end || c.start <= values.end) &&
						(!c.end || c.end >= values.start),
				)
			)
				throw new Rejection("OVERLAP", 409);
			return (
				await db
					.insert(contract)
					.values({ ...values, orgId })
					.returning()
			)[0].id;
		}
		case "shift":
		case "absence": {
			can(action === "shift" ? admin : [...personnel, "employee"], role);
			const v = period.parse(payload);
			await person(v.employeeId);
			if (v.end <= v.start) throw new Rejection("INVALID");
			if (action === "shift") {
				if (v.end.getTime() - v.start.getTime() > 86400000)
					throw new Rejection("INVALID");
				await conflict(v.employeeId, v.start, v.end);
				return (
					await db
						.insert(shift)
						.values({ ...v, orgId })
						.returning()
				)[0].id;
			}
			return (
				await db
					.insert(absence)
					.values({ ...v, orgId })
					.returning()
			)[0].id;
		}
		case "publish": {
			can(admin, role);
			const { id } = idInput.parse(payload);
			return required(
				(
					await db
						.update(shift)
						.set({ published: true })
						.where(
							and(
								eq(shift.orgId, orgId),
								eq(shift.id, id),
								eq(shift.published, false),
							),
						)
						.returning()
				)[0],
			).id;
		}
		case "decideLeave": {
			can(personnel, role);
			const { id, status } = idInput
				.extend({ status: z.enum(["approved", "rejected"]) })
				.parse(payload);
			const a = required(
				(
					await db
						.select()
						.from(absence)
						.where(
							and(
								eq(absence.orgId, orgId),
								eq(absence.id, id),
								eq(absence.status, "pending"),
							),
						)
				)[0],
			);
			if (status === "approved") await conflict(a.employeeId, a.start, a.end);
			await db
				.update(absence)
				.set({ status })
				.where(and(eq(absence.orgId, orgId), eq(absence.id, id)));
			return id;
		}
		case "clockIn":
		case "clockOut": {
			can([...admin, "employee"], role);
			const v = (
				action === "clockIn"
					? z.strictObject({ employeeId })
					: z.strictObject({
							employeeId,
							breakMinutes: z.int().min(0).max(1440),
						})
			).parse(payload);
			await person(v.employeeId);
			const open = and(
				eq(attendance.orgId, orgId),
				eq(attendance.employeeId, v.employeeId),
				isNull(attendance.end),
			);
			const [entry] = await db.select().from(attendance).where(open);
			const now = new Date();
			if (action === "clockIn") {
				if (entry) throw new Rejection("ALREADY_OPEN", 409);
				return (
					await db
						.insert(attendance)
						.values({ orgId, employeeId: v.employeeId, start: now })
						.returning()
				)[0].id;
			}
			const minutes = z.int().parse("breakMinutes" in v ? v.breakMinutes : 0);
			if (!entry || now.getTime() - entry.start.getTime() <= minutes * 60000)
				throw new Rejection("INVALID");
			await db
				.update(attendance)
				.set({ end: now, breakMinutes: minutes })
				.where(open);
			return entry.id;
		}
		case "approve": {
			can(personnel, role);
			const { id } = idInput.parse(payload);
			const row = required(
				(
					await db
						.select()
						.from(attendance)
						.where(and(eq(attendance.orgId, orgId), eq(attendance.id, id)))
				)[0],
			);
			if (row.approved || !row.end) throw new Rejection("INVALID");
			if ((await person(row.employeeId)).userId === actor)
				throw new Rejection("FORBIDDEN", 403);
			await db
				.update(attendance)
				.set({ approved: true })
				.where(and(eq(attendance.orgId, orgId), eq(attendance.id, id)));
			return id;
		}
		case "sales": {
			can(finance, role);
			const { locationId, rows } = z
				.strictObject({
					locationId: z.uuid(),
					rows: z
						.array(
							z.strictObject({
								externalId: label,
								at: instant,
								grossGrosz: z.int().min(-100000000).max(100000000),
								currency: z.literal("PLN"),
							}),
						)
						.min(1)
						.max(1000),
				})
				.parse(payload);
			await site(locationId);
			const added = await db
				.insert(sale)
				.values(
					rows.map(({ externalId, at, grossGrosz }) => ({
						orgId,
						locationId,
						externalId,
						at,
						grossGrosz,
					})),
				)
				.onConflictDoNothing()
				.returning({ id: sale.id });
			if (!added.length) throw new Rejection("DUPLICATE", 409);
			return added[0].id;
		}
		case "scenario": {
			can(finance, role);
			const { name, ...inputs } = z
				.strictObject({
					name: label,
					revenueGrosz: z.int().min(0).max(1e11),
					minutes: z.int().min(0).max(1e7),
					rateGrosz: z.int().positive().max(1e6),
				})
				.parse(payload);
			return (
				await db
					.insert(scenario)
					.values({ orgId, name, inputs, result: simulate(inputs) })
					.returning()
			)[0].id;
		}
		default:
			throw new Rejection("INVALID");
	}
}

export async function readWorkspace(
	db: DB,
	org: Org,
	role: string,
	actor: string,
) {
	const orgId = org.id;
	const self = role === "employee";
	if (!self && !personnel.includes(role) && !finance.includes(role))
		return { access: "audit" as const };
	const locations = await db
		.select()
		.from(location)
		.where(eq(location.orgId, orgId));
	const employees = await db
		.select()
		.from(employee)
		.where(
			and(
				eq(employee.orgId, orgId),
				self ? eq(employee.userId, actor) : undefined,
			),
		);
	const ids = employees.map((e) => e.id);
	const shifts = await db
		.select()
		.from(shift)
		.where(
			and(
				eq(shift.orgId, orgId),
				inArray(shift.employeeId, ids),
				self ? eq(shift.published, true) : undefined,
			),
		)
		.orderBy(desc(shift.start));
	const hours = await db
		.select()
		.from(attendance)
		.where(
			and(eq(attendance.orgId, orgId), inArray(attendance.employeeId, ids)),
		)
		.orderBy(desc(attendance.start));
	const leaves = await db
		.select()
		.from(absence)
		.where(and(eq(absence.orgId, orgId), inArray(absence.employeeId, ids)))
		.orderBy(desc(absence.start));
	const contracts = await db
		.select()
		.from(contract)
		.where(and(eq(contract.orgId, orgId), inArray(contract.employeeId, ids)));
	const blocks = await db
		.select()
		.from(availability)
		.where(
			and(eq(availability.orgId, orgId), inArray(availability.employeeId, ids)),
		);
	const offers =
		self || admin.includes(role)
			? (
					await db
						.select({
							id: coverage.id,
							fromId: coverage.fromId,
							candidateId: coverage.candidateId,
							start: shift.start,
							end: shift.end,
							position: employee.position,
							locationId: employee.locationId,
							skills: employee.skills,
						})
						.from(coverage)
						.innerJoin(
							shift,
							and(eq(coverage.shiftId, shift.id), eq(shift.orgId, orgId)),
						)
						.innerJoin(
							employee,
							and(eq(coverage.fromId, employee.id), eq(employee.orgId, orgId)),
						)
						.where(
							and(
								eq(coverage.orgId, orgId),
								eq(coverage.status, "pending"),
								gt(shift.start, new Date()),
							),
						)
				)
					.filter(
						(o) =>
							!self ||
							employees.some(
								(e) =>
									!o.candidateId &&
									e.id !== o.fromId &&
									e.locationId === o.locationId &&
									e.position === o.position &&
									o.skills.every((s) => e.skills.includes(s)),
							),
					)
					.map((o) => ({
						id: o.id,
						start: o.start,
						end: o.end,
						position: o.position,
						...(self ? {} : { candidateId: o.candidateId }),
					}))
			: [];
	const reviewed = shifts.map((s) => ({
		...s,
		missingContract: !contracts.some(
			(c) =>
				c.employeeId === s.employeeId &&
				c.start <= localDay(s.start, org.timezone) &&
				(!c.end ||
					c.end >= localDay(new Date(s.end.getTime() - 1), org.timezone)),
		),
	}));
	const records = {
		locations,
		employees,
		contracts,
		shifts: reviewed,
		hours,
		leaves,
		offers,
		blocks,
	};
	if (!finance.includes(role)) return { access: "staff" as const, ...records };
	const sales = await db.select().from(sale).where(eq(sale.orgId, orgId));
	const scenarios = await db
		.select()
		.from(scenario)
		.where(eq(scenario.orgId, orgId))
		.orderBy(desc(scenario.createdAt))
		.limit(50);
	return {
		access: "finance" as const,
		...records,
		scenarios,
		branches: locations.map((l) => {
			const staff = employees
				.filter((e) => e.locationId === l.id)
				.map((e) => e.id);
			return {
				name: l.name,
				...metrics(
					sales.filter((s) => s.locationId === l.id),
					hours.filter((h) => staff.includes(h.employeeId)),
					contracts,
					org.timezone,
				),
			};
		}),
	};
}
