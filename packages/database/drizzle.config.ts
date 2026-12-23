import { defineConfig } from "drizzle-kit";
import { databaseUrl } from "../contracts/index";
const url = process.env.MIGRATION_DATABASE_URL;
export default defineConfig({
	dialect: "postgresql",
	schema: "./schema.ts",
	out: "./migrations",
	...(url ? { dbCredentials: { url: databaseUrl.parse(url) } } : {}),
});
