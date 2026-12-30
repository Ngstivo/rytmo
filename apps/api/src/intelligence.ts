type Assumptions = { revenueGrosz: number; minutes: number; rateGrosz: number };
export function simulate({ revenueGrosz, minutes, rateGrosz }: Assumptions) {
	const labourGrosz = Math.round((minutes * rateGrosz) / 60);
	return {
		labourGrosz,
		share: revenueGrosz > 0 ? labourGrosz / revenueGrosz : null,
	};
}
export function localDay(at: Date, timeZone: string) {
	const parts = new Intl.DateTimeFormat("en-CA", {
		timeZone,
		year: "numeric",
		month: "2-digit",
		day: "2-digit",
	}).formatToParts(at);
	return ["year", "month", "day"]
		.map((t) => parts.find((p) => p.type === t)?.value)
		.join("-");
}
export function metrics(
	sales: { grossGrosz: number; at: Date }[],
	hours: {
		start: Date;
		end: Date | null;
		approved: boolean;
		breakMinutes: number;
		employeeId: string;
	}[],
	contracts: {
		employeeId: string;
		start: string;
		end: string | null;
		hourlyGrosz: number;
	}[],
	zone: string,
) {
	const revenueGrosz = sales.reduce((n, s) => n + s.grossGrosz, 0);
	let cost = 0,
		unpriced = 0,
		duration = 0;
	const approved = hours.filter((h) => h.approved && h.end);
	for (const h of approved) {
		if (!h.end) continue;
		const ms = h.end.getTime() - h.start.getTime() - h.breakMinutes * 60000;
		duration += ms;
		const day = localDay(h.start, zone);
		const through = localDay(new Date(h.end.getTime() - 1), zone);
		const c = contracts.find(
			(c) =>
				c.employeeId === h.employeeId &&
				c.start <= day &&
				(!c.end || c.end >= through),
		);
		if (!c || ms <= 0) {
			unpriced++;
			continue;
		}
		cost += Number((BigInt(ms) * BigInt(c.hourlyGrosz) + 1800000n) / 3600000n);
	}
	const labourGrosz = approved.length && !unpriced ? cost : null;
	const byDay = new Map<string, number>();
	for (const s of sales) {
		const day = localDay(s.at, zone);
		byDay.set(day, (byDay.get(day) ?? 0) + s.grossGrosz);
	}
	const daily = [...byDay.entries()]
		.sort(([a], [b]) => a.localeCompare(b))
		.slice(-7);
	const forecast =
		daily.length === 7
			? Math.round(daily.reduce((n, [, v]) => n + v, 0) / 7)
			: null;
	return {
		revenueGrosz: sales.length ? revenueGrosz : null,
		transactions: sales.length,
		labourGrosz,
		approvedHours: duration / 3600000,
		unpriced,
		share:
			labourGrosz !== null && revenueGrosz > 0
				? labourGrosz / revenueGrosz
				: null,
		revenuePerHourGrosz:
			duration > 0 && sales.length
				? Math.round((revenueGrosz * 3600000) / duration)
				: null,
		forecast,
	};
}
