import {
	pgTable,
	uuid,
	text,
	integer,
	timestamp,
	date,
	unique,
	foreignKey,
	check,
	index,
	pgEnum,
	boolean,
	jsonb,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { orgId, user } from "./identity";
const base = () => ({
	id: uuid().defaultRandom().primaryKey(),
	orgId: orgId(),
	createdAt: timestamp("created_at", { withTimezone: true })
		.defaultNow()
		.notNull(),
});
const time = (name: string) =>
	timestamp(name, { withTimezone: true }).notNull();
export const location = pgTable(
	"location",
	{ ...base(), name: text().notNull() },
	(t) => [unique().on(t.orgId, t.id), unique().on(t.orgId, t.name)],
);
export const employee = pgTable(
	"employee",
	{
		...base(),
		locationId: uuid("location_id").notNull(),
		name: text().notNull(),
		position: text().notNull(),
		email: text().notNull(),
		skills: text().array().default([]).notNull(),
		userId: text("user_id").references(() => user.id),
		active: boolean().notNull().default(true),
	},
	(t) => [
		unique().on(t.orgId, t.id),
		unique().on(t.orgId, t.email),
		unique().on(t.orgId, t.userId),
		foreignKey({
			columns: [t.orgId, t.locationId],
			foreignColumns: [location.orgId, location.id],
		}),
	],
);
const staff = () => ({ ...base(), employeeId: uuid("employee_id").notNull() });
export const contract = pgTable(
	"contract",
	{
		...staff(),
		kind: text().notNull(),
		start: date().notNull(),
		end: date(),
		hourlyGrosz: integer("hourly_grosz").notNull(),
	},
	(t) => [
		check("rate_positive", sql`${t.hourlyGrosz}>0`),
		check("contract_dates", sql`${t.end} is null or ${t.end}>=${t.start}`),
		foreignKey({
			columns: [t.orgId, t.employeeId],
			foreignColumns: [employee.orgId, employee.id],
		}),
		unique().on(t.orgId, t.employeeId, t.start),
	],
);
const interval = () => ({
	...staff(),
	start: time("starts_at"),
	end: time("ends_at"),
});
export const shift = pgTable(
	"shift",
	{ ...interval(), published: boolean().default(false).notNull() },
	(t) => [
		unique().on(t.orgId, t.id),
		check("shift_dates", sql`${t.end}>${t.start}`),
		index().on(t.orgId, t.employeeId, t.start),
		foreignKey({
			columns: [t.orgId, t.employeeId],
			foreignColumns: [employee.orgId, employee.id],
		}),
	],
);
export const approval = pgEnum("approval", ["pending", "approved", "rejected"]);
export const absence = pgTable(
	"absence",
	{ ...interval(), status: approval().default("pending").notNull() },
	(t) => [
		check("absence_dates", sql`${t.end}>${t.start}`),
		index().on(t.orgId, t.employeeId, t.start),
		foreignKey({
			columns: [t.orgId, t.employeeId],
			foreignColumns: [employee.orgId, employee.id],
		}),
	],
);
export const attendance = pgTable(
	"attendance",
	{
		...staff(),
		start: time("clock_in"),
		end: timestamp("clock_out", { withTimezone: true }),
		breakMinutes: integer("break_minutes").notNull().default(0),
		approved: boolean().default(false).notNull(),
	},
	(t) => [
		check(
			"attendance_dates",
			sql`(${t.end} is null and not ${t.approved} or ${t.end}>${t.start}) and ${t.breakMinutes}>=0`,
		),
		index().on(t.orgId, t.employeeId, t.start),
		unique().on(t.orgId, t.employeeId, t.start),
		foreignKey({
			columns: [t.orgId, t.employeeId],
			foreignColumns: [employee.orgId, employee.id],
		}),
	],
);
export const sale = pgTable(
	"sale",
	{
		...base(),
		locationId: uuid("location_id").notNull(),
		externalId: text("external_id").notNull(),
		at: time("sold_at"),
		grossGrosz: integer("gross_grosz").notNull(),
	},
	(t) => [
		unique().on(t.orgId, t.locationId, t.externalId),
		index().on(t.orgId, t.at),
		foreignKey({
			columns: [t.orgId, t.locationId],
			foreignColumns: [location.orgId, location.id],
		}),
	],
);
export const scenario = pgTable("scenario", {
	...base(),
	name: text().notNull(),
	inputs: jsonb().notNull(),
	result: jsonb().notNull(),
});
export const subscription = pgTable("subscription", {
	orgId: orgId().primaryKey(),
	plan: text().notNull(),
	status: text().notNull(),
	revision: integer().notNull(),
	validUntil: time("valid_until"),
});
export const billingEvent = pgTable("billing_event", {
	...base(),
	externalId: text("external_id").unique().notNull(),
	revision: integer().notNull(),
});
export const brief = pgTable("operations_brief", {
	...base(),
	author: text().notNull(),
	source: text().notNull(),
	summary: text().notNull(),
	inputs: jsonb().notNull(),
});

export const coverage = pgTable(
	"coverage_request",
	{
		...base(),
		shiftId: uuid("shift_id").notNull(),
		fromId: uuid("from_id").notNull(),
		candidateId: uuid("candidate_id"),
		status: approval().default("pending").notNull(),
	},
	(t) => [
		foreignKey({
			columns: [t.orgId, t.shiftId],
			foreignColumns: [shift.orgId, shift.id],
		}),
		foreignKey({
			columns: [t.orgId, t.fromId],
			foreignColumns: [employee.orgId, employee.id],
		}),
		foreignKey({
			columns: [t.orgId, t.candidateId],
			foreignColumns: [employee.orgId, employee.id],
		}),
	],
);
export const availability = pgTable("unavailable_period", interval(), (t) => [
	check("valid_interval", sql`${t.end}>${t.start}`),
	foreignKey({
		columns: [t.orgId, t.employeeId],
		foreignColumns: [employee.orgId, employee.id],
	}),
]);
