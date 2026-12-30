import { z } from "zod";
import { Rejection } from "./validation";
type Signals = {
	pendingApprovals: number;
	drafts: number;
	unpriced: number;
	missingSales: number;
};
export async function summarize(
	input: Signals,
	language: string,
	endpoint?: string,
	token?: string,
) {
	const keys = Object.entries(input)
		.filter(([, n]) => n > 0)
		.map(([k]) => k);
	if (!endpoint || !token)
		return { source: "rules", summary: keys.join(",") || "clear" };
	if (!endpoint.startsWith("https://")) throw new Rejection("INVALID");
	const response = await fetch(endpoint, {
		method: "POST",
		headers: {
			authorization: `Bearer ${token}`,
			"content-type": "application/json",
		},
		body: JSON.stringify({ input, language }),
		signal: AbortSignal.timeout(6000),
		redirect: "error",
	});
	if (!response.ok) throw new Rejection("UNAVAILABLE");
	return {
		source: "provider",
		summary: z
			.object({ summary: z.string().trim().min(1).max(1500) })
			.parse(await response.json()).summary,
	};
}
