import { z } from "zod";
export const databaseUrl = z
	.url({ protocol: /^postgres(ql)?$/ })
	.refine((value) => {
		const url = new URL(value);
		return (
			!!url.hostname &&
			url.pathname.length > 1 &&
			(["localhost", "127.0.0.1"].includes(url.hostname) ||
				["require", "verify-full"].includes(
					url.searchParams.get("sslmode") ?? "",
				))
		);
	});
export const apiUrl = z.url({ protocol: /^https?$/ }).refine((value) => {
	const url = new URL(value);
	return (
		!url.username &&
		!url.password &&
		(url.protocol === "https:" ||
			["localhost", "127.0.0.1"].includes(url.hostname))
	);
});
export const status = z.object({
	data: z.object({ status: z.enum(["alive", "ready"]) }),
	requestId: z.uuid(),
});
export type Status = z.infer<typeof status>;
export const locales = ["pl", "en"] as const;
export const locale = z.enum(locales);
