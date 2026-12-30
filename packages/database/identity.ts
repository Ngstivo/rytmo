import {
	pgTable,
	text,
	timestamp,
	boolean,
	integer,
	bigint,
	uuid,
	unique,
	primaryKey,
	pgEnum,
	index,
} from "drizzle-orm/pg-core";
const times = () => ({
	createdAt: timestamp("created_at", { withTimezone: true })
		.defaultNow()
		.notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true })
		.defaultNow()
		.notNull(),
});
const id = () => text().primaryKey();
const expires = () => timestamp("expires_at", { withTimezone: true }).notNull();
export const user = pgTable("app_user", {
	id: id(),
	name: text().notNull(),
	email: text().unique().notNull(),
	emailVerified: boolean("email_verified").notNull().default(false),
	image: text(),
	...times(),
});
const uid = () =>
	text("user_id")
		.notNull()
		.references(() => user.id, { onDelete: "cascade" });
export const session = pgTable(
	"auth_session",
	{
		id: id(),
		token: text().unique().notNull(),
		userId: uid(),
		expiresAt: expires(),
		ipAddress: text("ip_address"),
		userAgent: text("user_agent"),
		...times(),
	},
	(t) => [index().on(t.userId)],
);
export const account = pgTable(
	"auth_account",
	{
		id: id(),
		userId: uid(),
		accountId: text("account_id").notNull(),
		providerId: text("provider_id").notNull(),
		accessToken: text("access_token"),
		refreshToken: text("refresh_token"),
		idToken: text("id_token"),
		scope: text(),
		accessTokenExpiresAt: timestamp("access_token_expires_at", {
			withTimezone: true,
		}),
		refreshTokenExpiresAt: timestamp("refresh_token_expires_at", {
			withTimezone: true,
		}),
		password: text(),
		...times(),
	},
	(t) => [unique().on(t.providerId, t.accountId), index().on(t.userId)],
);
export const verification = pgTable(
	"auth_verification",
	{
		id: id(),
		identifier: text().notNull(),
		value: text().notNull(),
		expiresAt: expires(),
		...times(),
	},
	(t) => [index().on(t.identifier)],
);
export const rateLimit = pgTable("auth_rate_limit", {
	id: id(),
	key: text().notNull().unique(),
	count: integer().notNull(),
	lastRequest: bigint("last_request", { mode: "number" }).notNull(),
});
export const organization = pgTable("organization", {
	id: uuid().defaultRandom().primaryKey(),
	name: text().notNull(),
	timezone: text().notNull().default("Europe/Warsaw"),
	currency: text().notNull().default("PLN"),
	language: text().notNull().default("pl"),
	...times(),
});
export const orgId = () =>
	uuid("org_id")
		.references(() => organization.id)
		.notNull();
export const role = pgEnum("membership_role", [
	"owner",
	"admin",
	"hr",
	"branch",
	"shift",
	"accountant",
	"employee",
	"auditor",
]);
export const membership = pgTable(
	"membership",
	{ orgId: orgId(), userId: uid(), role: role().notNull(), ...times() },
	(t) => [primaryKey({ columns: [t.orgId, t.userId] }), index().on(t.userId)],
);
export const invite = pgTable(
	"invitation",
	{
		id: uuid().primaryKey().defaultRandom(),
		orgId: orgId(),
		email: text().notNull(),
		role: role().notNull(),
		expiresAt: expires(),
		...times(),
	},
	(t) => [unique().on(t.orgId, t.email)],
);
export const audit = pgTable(
	"audit_event",
	{
		id: uuid().primaryKey().defaultRandom(),
		orgId: orgId(),
		actor: text().notNull(),
		action: text().notNull(),
		target: text().notNull(),
		at: timestamp({ withTimezone: true }).notNull().defaultNow(),
	},
	(t) => [index().on(t.orgId, t.at)],
);
export const testInbox = pgTable("test_inbox", {
	id: uuid().defaultRandom().primaryKey(),
	recipient: text().notNull(),
	subject: text().notNull(),
	body: text().notNull(),
	createdAt: timestamp("created_at", { withTimezone: true })
		.defaultNow()
		.notNull(),
});
