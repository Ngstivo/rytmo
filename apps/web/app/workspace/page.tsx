import { getLocale } from "next-intl/server";
import { cookies } from "next/headers";
import Console from "./console";
export default async function Workspace() {
	const lang = await getLocale();
	const messages = (await import(`../../messages/workspace-${lang}.json`))
		.default;
	async function toggle() {
		"use server";
		(await cookies()).set("language", lang === "en" ? "pl" : "en", {
			httpOnly: true,
			sameSite: "lax",
		});
	}
	return <Console lang={lang} t={messages} toggle={toggle} />;
}
