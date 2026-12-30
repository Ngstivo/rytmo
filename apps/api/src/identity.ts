import { betterAuth } from "better-auth/minimal";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { drizzle } from "../../../packages/database/orm";
import { Pool } from "../../../packages/database/orm";
import { apiUrl, databaseUrl } from "@rytmo/contracts";
import * as schema from "../../../packages/database/schema";
import type {
	PgDatabase,
	PgQueryResultHKT,
} from "../../../packages/database/orm";
export type DB = PgDatabase<PgQueryResultHKT>;
export type Mail = (
	recipient: string,
	subject: string,
	body: string,
) => Promise<void>;
export type Service = {
	db: DB;
	origin: string;
	secret: string;
	mail: Mail;
	close: () => Promise<void>;
};
export type Settings = {
	BILLING_SECRET?: string;
	AI_ENDPOINT?: string;
	AI_TOKEN?: string;
	APP_DATABASE_URL?: string;
	APP_ORIGIN?: string;
	AUTH_SECRET?: string;
	TEST_INBOX?: string;
	EMAIL_ENDPOINT?: string;
	EMAIL_TOKEN?: string;
};
export function connect(env: Settings): Service | null {
	const testMode =
		env.APP_ORIGIN === "https://localhost:3000" &&
		env.TEST_INBOX === "synthetic-only";
	const parsed = apiUrl.safeParse(env.APP_ORIGIN);
	const dbUrl = databaseUrl.safeParse(env.APP_DATABASE_URL);
	if (
		!parsed.success ||
		!dbUrl.success ||
		!env.AUTH_SECRET ||
		env.AUTH_SECRET.length < 32 ||
		(!testMode &&
			(!env.EMAIL_TOKEN || !env.EMAIL_ENDPOINT?.startsWith("https://")))
	)
		return null;
	const pool = new Pool({
		connectionString: dbUrl.data,
		max: 2,
		connectionTimeoutMillis: 5000,
	});
	const endpoint = env.EMAIL_ENDPOINT;
	const db = drizzle(pool);
	return {
		db,
		origin: new URL(parsed.data).origin,
		secret: env.AUTH_SECRET,
		close: () => pool.end(),
		mail: async (to, subject, text) => {
			if (testMode) {
				if (!/^[a-z0-9-]+@example\.invalid$/.test(to))
					throw Error("Synthetic email required");
				await db
					.insert(schema.testInbox)
					.values({ recipient: to, subject, body: text });
				return;
			}
			if (!endpoint) throw Error("No mail adapter");
			const response = await fetch(endpoint, {
				method: "POST",
				redirect: "error",
				headers: {
					authorization: `Bearer ${env.EMAIL_TOKEN}`,
					"content-type": "application/json",
				},
				body: JSON.stringify({ to, subject, text }),
				signal: AbortSignal.timeout(6000),
			});
			if (!response.ok) throw Error("Mail unavailable");
		},
	};
}
export function identity({ db, origin, secret, mail }: Service) {
	return betterAuth({
		baseURL: origin,
		secret,
		trustedOrigins: [origin],
		database: drizzleAdapter(db, { provider: "pg", schema, transaction: true }),
		telemetry: { enabled: false },
		logger: { disabled: true },
		advanced: {
			useSecureCookies: origin.startsWith("https://"),
			ipAddress: { ipAddressHeaders: ["cf-connecting-ip"] },
		},
		session: { expiresIn: 604800, updateAge: 86400, freshAge: 1800 },
		emailAndPassword: {
			enabled: true,
			minPasswordLength: 12,
			maxPasswordLength: 128,
			requireEmailVerification: true,
			revokeSessionsOnPasswordReset: true,
			sendResetPassword: async ({ user, url }) =>
				mail(user.email, "RYTMO · Reset hasła / Password reset", url),
		},
		emailVerification: {
			sendOnSignUp: true,
			sendOnSignIn: true,
			expiresIn: 3600,
			sendVerificationEmail: async ({ user, url }) =>
				mail(user.email, "RYTMO · Potwierdź adres / Verify email", url),
		},
		rateLimit: {
			enabled: true,
			storage: "database",
			window: 60,
			max: 100,
			customRules: {
				"/sign-in/email": { window: 60, max: 5 },
				"/request-password-reset": { window: 300, max: 3 },
				"/sign-up/email": { window: 300, max: 5 },
			},
		},
	});
}
