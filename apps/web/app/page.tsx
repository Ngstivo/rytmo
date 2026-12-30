import { apiUrl, status } from "@rytmo/contracts";
import { getLocale, getTranslations } from "next-intl/server";
import { Activity, Database, Server } from "lucide-react";
import { cookies } from "next/headers";
import { Suspense } from "react";
async function check(path: string, expected: string) {
	try {
		const res = await fetch(new URL(path, apiUrl.parse(process.env.API_URL)), {
			cache: "no-store",
			signal: AbortSignal.timeout(5000),
		});
		return res.ok && status.parse(await res.json()).data.status === expected;
	} catch {
		return false;
	}
}
async function Results() {
	const t = await getTranslations();
	const results = await Promise.all([
		check("/health", "alive"),
		check("/ready", "ready"),
	]);
	return (
		<section>
			{(["api", "db"] as const).map((key, i) => (
				<div key={key}>
					{i ? <Database /> : <Server />}
					{t(key)}
					<strong className={results[i] ? "ok" : "bad"}>
						{t(results[i] ? "ok" : "bad")}
					</strong>
				</div>
			))}
		</section>
	);
}
export default async function Page() {
	const t = await getTranslations();
	const lang = await getLocale();
	async function toggle() {
		"use server";
		const jar = await cookies();
		jar.set("language", jar.get("language")?.value === "en" ? "pl" : "en", {
			sameSite: "lax",
			httpOnly: true,
		});
	}
	return (
		<main>
			<header>
				<Activity />
				RYTMO
				<form action={toggle}>
					<button type="submit">{lang === "pl" ? "English" : "Polski"}</button>
				</form>
			</header>
			<h1>{t("title")}</h1>
			<p>
				<a href="/workspace">{t("workspace")}</a>
			</p>
			<Suspense fallback={<p>{t("loading")}</p>}>
				<Results />
			</Suspense>
			<a href="/">{t("retry")}</a>
		</main>
	);
}
