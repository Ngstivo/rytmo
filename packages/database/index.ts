import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { eq } from "drizzle-orm";
import { databaseUrl } from "@rytmo/contracts";
import { capabilities } from "./schema";
export async function probe(input: unknown) {
	const url = databaseUrl.parse(input);
	const db = drizzle(
		neon(url, { fetchOptions: { signal: AbortSignal.timeout(3000) } }),
	);
	const rows = await db
		.select({ name: capabilities.name })
		.from(capabilities)
		.where(eq(capabilities.name, "foundation"))
		.limit(1);
	return rows.length === 1;
}
