import { getRequestConfig } from "next-intl/server";
import { cookies } from "next/headers";
import { locale } from "@rytmo/contracts";
export default getRequestConfig(async () => {
	const lang = locale
		.catch("pl")
		.parse((await cookies()).get("language")?.value);
	return {
		locale: lang,
		timeZone: "Europe/Warsaw",
		messages: (await import(`../messages/${lang}.json`)).default,
	};
});
