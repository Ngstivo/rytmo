import { pgTable, text, timestamp } from "drizzle-orm/pg-core";
export const capabilities = pgTable("schema_capabilities", {
	name: text().primaryKey(),
	installedAt: timestamp("installed_at", { withTimezone: true })
		.defaultNow()
		.notNull(),
});
export * from "./identity";
export * from "./operations";
