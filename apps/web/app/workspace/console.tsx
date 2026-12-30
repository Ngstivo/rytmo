"use client";
import {
	useEffect,
	useState,
	useRef,
	type FormEvent,
	type ReactNode,
} from "react";
import {
	Activity,
	CalendarDays,
	Users,
	Clock,
	ChartColumn,
	LockKeyhole,
	LayoutDashboard,
	CalendarOff,
} from "lucide-react";
import { Temporal } from "@js-temporal/polyfill";
import Papa from "papaparse";
import "./workspace.css";
type Named = { id: string; name: string };
type Member = Named & { role: string };
type Profile = {
	name: string;
	email: string;
	groups: Member[];
	invitations: Member[];
};
type Entry = {
	id: string;
	employeeId: string;
	start: string;
	end: string | null;
};
type Totals = { labourGrosz: number | null; share: number | null };
type State = {
	offers: {
		id: string;
		start: string;
		end: string;
		position: string;
		candidateId?: string;
	}[];
	blocks: Entry[];
	limits: { plan: string; employees: number; locations: number };
	briefs: { id: string; summary: string; source: string; createdAt: string }[];
	org: Named & { timezone: string };
	role: string;
	locations: Named[];
	employees: (Named & { position: string })[];
	contracts: (Entry & { kind: string; hourlyGrosz: number })[];
	shifts: (Entry & { missingContract: boolean; published: boolean })[];
	leaves: (Entry & { status: string })[];
	hours: (Entry & { approved: boolean; breakMinutes: number })[];
	members: Member[];
	history: { id: string; at: string; action: string }[];
	branches?: (Totals & {
		name: string;
		revenueGrosz: number | null;
		approvedHours: number;
		forecast: number | null;
	})[];
	scenarios?: (Named & { result: Totals })[];
};
type Sale = {
	externalId: string;
	at: string;
	grossGrosz: number;
	currency: string;
};
const tabs = {
	overview: LayoutDashboard,
	team: Users,
	schedule: CalendarDays,
	time: Clock,
	leave: CalendarOff,
	profit: ChartColumn,
	settings: LockKeyhole,
};
const path = (key: string) => `v1/organizations/${key}/workspace`;
async function request(path: string, body?: unknown) {
	const response = await fetch(`/api/${path}`, {
		method: body ? "POST" : "GET",
		headers: { "content-type": "application/json" },
		cache: "no-store",
		body: body ? JSON.stringify(body) : undefined,
	});
	if (!response.ok)
		throw new Error(
			(
				{
					401: "login",
					409: "conflict",
					403: "denied",
					400: "invalid",
					503: "unavailable",
				} as Record<number, string>
			)[response.status] ?? "error",
		);
	return (await response.json()).data;
}
export default function Console({
	lang,
	t,
	toggle,
}: {
	lang: string;
	t: Record<string, string>;
	toggle: () => Promise<void>;
}) {
	const [profile, setProfile] = useState<Profile>();
	const [state, setState] = useState<State>();
	const [mode, setMode] = useState("login");
	const [tab, setTab] = useState("overview");
	const [notice, setNotice] = useState("");
	const [busy, setBusy] = useState(true);
	const [rows, setRows] = useState<Sale[]>([]);
	const epoch = useRef(0);
	const id = state?.org.id;
	const role = state?.role ?? "";
	const manage = ["owner", "admin"].includes(role);
	const hr = manage || role === "hr";
	const finance = manage || role === "accountant";
	const zone = state?.org.timezone ?? "Europe/Warsaw";
	const format = new Intl.NumberFormat(lang, {
		style: "currency",
		currency: "PLN",
	});
	const money = (n: number | null) =>
		n === null ? t.missing : format.format(n / 100);
	const share = (n: number | null) =>
		n === null
			? t.missing
			: new Intl.NumberFormat(lang, {
					style: "percent",
					maximumFractionDigits: 1,
				}).format(n);
	const when = (s: string) =>
		new Date(s).toLocaleString(lang, {
			timeZone: zone,
			dateStyle: "medium",
			timeStyle: "short",
		});
	const worker = (key: string) =>
		state?.employees.find((p) => p.id === key)?.name ?? "—";

	async function run(fn: () => Promise<void>) {
		setBusy(true);
		setNotice("");
		try {
			await fn();
		} catch (err) {
			const message = err instanceof Error ? err.message : "error";
			if (message === "denied") {
				setState(undefined);
				setRows([]);
			}
			if (message === "login") {
				setProfile(undefined);
				setState(undefined);
				setMode("login");
			}
			setNotice(message in t && message !== "login" ? message : "error");
		} finally {
			setBusy(false);
		}
	}
	async function refresh(key?: string) {
		const next: Profile = await request("v1/me");
		const current = key ?? next.groups[0]?.id;
		setProfile(next);
		setState(current ? await request(path(current)) : undefined);
	}
	useEffect(() => {
		const n = ++epoch.current;
		const query = new URLSearchParams(location.search);
		if (query.get("token")) {
			setMode("reset");
			setBusy(false);
			return;
		}
		request("v1/me")
			.then(async (p: Profile) => {
				const group = p.groups[0];
				const data = group ? await request(path(group.id)) : undefined;
				if (epoch.current === n) {
					setProfile(p);
					setState(data);
				}
			})
			.catch((e) => {
				if (e.message !== "login")
					setNotice(e.message === "unavailable" ? "unavailable" : "error");
			})
			.finally(() => setBusy(false));
	}, []);
	async function mutate(action: string, payload: unknown) {
		if (!id) return;
		await request(path(id), { action, payload });
		await refresh(id);
		setNotice("saved");
	}
	function act(action: string, payload: unknown) {
		return run(() => mutate(action, payload));
	}
	function submit(action: string) {
		return (e: FormEvent<HTMLFormElement>) => {
			e.preventDefault();
			const form = e.currentTarget;
			const data = new FormData(form);
			const val = (k: string) => String(data.get(k) ?? "").trim();
			const amount = (k: string) => {
				const s = val(k).replace(",", ".");
				if (!/^\d+(\.\d{1,2})?$/.test(s)) throw Error("invalid");
				return Math.round(Number(s) * 100);
			};
			const local = (k: string) =>
				Temporal.PlainDateTime.from(val(k))
					.toZonedDateTime(zone, { disambiguation: "reject" })
					.toInstant()
					.toString();
			void run(async () => {
				const email = val("email"),
					password = String(data.get("password") ?? ""),
					name = val("name"),
					employeeId = val("employeeId"),
					locationId = val("locationId");
				const url = `${location.origin}/workspace`;
				if (action === "register" || action === "login") {
					await request(
						action === "login" ? "auth/sign-in/email" : "auth/sign-up/email",
						{
							email,
							password,
							...(action === "register" ? { name } : {}),
							callbackURL: url,
						},
					);
					if (action === "login") await refresh();
					else {
						setMode("login");
						setNotice("checkMail");
					}
				} else if (action === "forgot") {
					await request("auth/request-password-reset", {
						email,
						redirectTo: url,
					});
					setNotice("checkMail");
				} else if (action === "reset") {
					await request("auth/reset-password", {
						newPassword: password,
						token: new URLSearchParams(location.search).get("token"),
					});
					history.replaceState(null, "", "/workspace");
					setMode("login");
					setNotice("saved");
				} else if (action === "profile") {
					await request("auth/update-user", { name });
					await refresh(id);
					setNotice("saved");
				} else if (action === "changePassword") {
					await request("auth/change-password", {
						currentPassword: password,
						newPassword: String(data.get("newPassword")),
						revokeOtherSessions: true,
					});
					setNotice("saved");
				} else if (action === "create") {
					const org = await request("v1/organizations", {
						name,
						language: lang,
					});
					setState(undefined);
					setTab("overview");
					setRows([]);
					await refresh(org.id);
				} else {
					const fields: Record<string, () => unknown> = {
						location: () => ({ name }),
						employee: () => ({
							name,
							email,
							locationId,
							position: val("position"),
							skills: val("skills")
								.split(",")
								.map((s) => s.trim())
								.filter(Boolean),
						}),
						contract: () => ({
							employeeId,
							kind: val("kind"),
							start: val("start"),
							end: val("end") || null,
							hourlyGrosz: amount("hourlyGrosz"),
						}),
						unavailable: () => ({
							employeeId,
							start: local("start"),
							end: local("end"),
						}),
						shift: () => ({
							employeeId,
							start: local("start"),
							end: local("end"),
						}),
						absence: () => ({
							employeeId,
							start: local("start"),
							end: local("end"),
						}),
						clockIn: () => ({ employeeId }),
						clockOut: () => ({
							employeeId,
							breakMinutes: Number(val("breakMinutes")),
						}),
						invite: () => ({ email, role: val("role") }),
						sales: () => ({ locationId, rows }),
						scenario: () => ({
							name,
							minutes: Number(val("minutes")),
							rateGrosz: amount("hourlyGrosz"),
							revenueGrosz: amount("revenueGrosz"),
						}),
					};
					await mutate(action, fields[action]());
					if (action === "sales") setRows([]);
				}
				form.reset();
			});
		};
	}
	function field(k: string, type = "text", required = true) {
		return (
			<label>
				{t[k]}
				<input
					name={k}
					type={type}
					required={required}
					min={type === "number" ? 0 : undefined}
					minLength={type === "password" ? 12 : undefined}
					maxLength={type === "password" ? 128 : 180}
					autoComplete={
						type === "password"
							? mode === "login"
								? "current-password"
								: "new-password"
							: undefined
					}
				/>
			</label>
		);
	}
	function select(k: string, options: Named[] = []) {
		return (
			<label>
				{t[k]}
				<select name={k} required defaultValue="">
					<option value="" disabled>
						—
					</option>
					{options.map((o) => (
						<option key={o.id} value={o.id}>
							{o.name}
						</option>
					))}
				</select>
			</label>
		);
	}
	function form(action: string, children: ReactNode) {
		return (
			<form key={action} onSubmit={submit(action)}>
				{children}
				<button
					disabled={busy || (action === "sales" && !rows.length)}
					type="submit"
					className="primary"
				>
					{t[action === "unavailable" ? "blockTime" : action]}
				</button>
			</form>
		);
	}
	const staff = select("employeeId", state?.employees);
	const site = select("locationId", state?.locations);
	const period = (
		<>
			{staff}
			{field("start", "datetime-local")}
			{field("end", "datetime-local")}
			<small>{zone}</small>
		</>
	);
	function exportHours() {
		const content = Papa.unparse(
			[
				[t.employeeId, t.start, t.end, t.breakMinutes],
				...(state?.hours ?? [])
					.filter((h) => h.approved)
					.map((h) => [
						worker(h.employeeId),
						h.start,
						h.end ?? "",
						String(h.breakMinutes),
					]),
			],
			{ escapeFormulae: true },
		);
		const link = document.createElement("a");
		link.href = URL.createObjectURL(
			new Blob(["\ufeff", content], { type: "text/csv;charset=utf-8" }),
		);
		link.download = "rytmo-hours.csv";
		link.click();
		URL.revokeObjectURL(link.href);
	}
	function parse(file?: File) {
		setRows([]);
		setNotice("");
		if (!file || file.size > 400000) {
			setNotice("invalid");
			return;
		}
		const current = ++epoch.current;
		Papa.parse<Record<string, string>>(file, {
			header: true,
			skipEmptyLines: true,
			complete: (result) => {
				if (current !== epoch.current) return;
				const dataset = result.data.map((r) => ({
					externalId: r.externalId,
					at: r.at,
					grossGrosz: Number(r.grossGrosz),
					currency: r.currency,
				}));
				if (
					result.errors.length ||
					!dataset.length ||
					dataset.length > 1000 ||
					new Set(dataset.map((r) => r.externalId)).size !== dataset.length ||
					dataset.some(
						(r, i) =>
							!r.externalId ||
							!r.at ||
							!/(Z|[+-]\d\d:\d\d)$/.test(r.at) ||
							!Number.isFinite(Date.parse(r.at)) ||
							!Number.isSafeInteger(r.grossGrosz) ||
							!/^[-]?\d+$/.test(result.data[i].grossGrosz ?? "") ||
							r.currency !== "PLN",
					)
				)
					setNotice("invalid");
				else setRows(dataset);
			},
			error: () => setNotice("invalid"),
		});
	}

	return (
		<main className="workspace">
			<header>
				<Activity size={32} />
				RYTMO
				<form action={toggle}>
					<button type="submit">{lang === "pl" ? "English" : "Polski"}</button>
				</form>
				{profile && (
					<button
						type="button"
						disabled={busy}
						onClick={() =>
							run(async () => {
								await request("auth/sign-out", {});
								location.replace("/workspace");
							})
						}
					>
						{t.logout}
					</button>
				)}
			</header>
			<p role="status">{busy ? t.busy : notice ? t[notice] : ""}</p>
			{!profile && !busy && (
				<section className="login">
					<h1>{t.app}</h1>
					<p>{t.intro}</p>
					{form(
						mode,
						<>
							{mode === "register" && field("name")}
							{mode !== "reset" && field("email", "email")}
							{mode !== "forgot" && field("password", "password")}
						</>,
					)}
					{["login", "register", "forgot"]
						.filter((m) => m !== mode)
						.map((m) => (
							<button
								type="button"
								key={m}
								onClick={() => {
									setMode(m);
									setNotice("");
								}}
							>
								{t[m]}
							</button>
						))}
				</section>
			)}
			{profile && (
				<fieldset disabled={busy}>
					<aside>
						<details>
							<summary>{profile.name}</summary>
							<p>{profile.email}</p>
							{form("profile", field("name"))}
							{form(
								"changePassword",
								<>
									{field("password", "password")}
									{field("newPassword", "password")}
								</>,
							)}
							<button
								type="button"
								onClick={() =>
									run(async () => {
										await request("auth/revoke-other-sessions", {});
										setNotice("saved");
									})
								}
							>
								{t.revokeOthers}
							</button>
						</details>
						{profile.groups.length > 0 && (
							<select
								aria-label={t.choose}
								value={id ?? ""}
								onChange={(event) => {
									const key = event.target.value;
									epoch.current++;
									setState(undefined);
									setTab("overview");
									setRows([]);
									void run(() => refresh(key));
								}}
							>
								<option disabled value="">
									{t.choose}
								</option>
								{profile.groups.map((g) => (
									<option value={g.id} key={g.id}>
										{g.name}
									</option>
								))}
							</select>
						)}
						<details open={!profile.groups.length}>
							<summary>{t.create}</summary>
							{form("create", field("name"))}
						</details>
					</aside>
					{profile.invitations.map((inv) => (
						<button
							key={inv.id}
							type="button"
							onClick={() =>
								run(async () => {
									const group = await request(
										`v1/invitations/${inv.id}/accept`,
										{},
									);
									epoch.current++;
									setRows([]);
									setTab("overview");
									setState(undefined);
									await refresh(group.orgId);
								})
							}
						>
							{t.accept} · {inv.name} · {t[inv.role]}
						</button>
					))}
					{state && (
						<article key={id}>
							<nav>
								{Object.entries(tabs)
									.filter(([k]) =>
										k === "settings"
											? role === "owner" || role === "auditor"
											: role === "auditor"
												? k === "overview"
												: k === "profit"
													? finance
													: true,
									)
									.map(([k, Icon]) => (
										<button
											type="button"
											key={k}
											aria-pressed={tab === k}
											onClick={() => {
												epoch.current++;
												setRows([]);
												setTab(k);
												setNotice("");
											}}
										>
											<Icon size={17} />
											{t[k]}
										</button>
									))}
							</nav>
							<h1>{t[tab]}</h1>
							{tab === "overview" && (
								<>
									<p>
										{state.org.name} · {t[role]} · {zone}
									</p>
									{finance && (
										<>
											<p>{t.basis}</p>
											{manage && (
												<section>
													<p>
														{t[state.limits.plan]} · {state.employees.length}/
														{state.limits.employees} {t.team} ·{" "}
														{state.locations.length}/{state.limits.locations}{" "}
														{t.locationId}
													</p>
													<button
														type="button"
														onClick={() => act("brief", {})}
													>
														{t.brief}
													</button>
													{state.briefs.slice(0, 1).map((item) => (
														<div key={item.id}>
															{when(item.createdAt)} ·{" "}
															{item.source === "rules"
																? item.summary
																		.split(",")
																		.map((key) => t[key])
																		.join(" · ")
																: item.summary}
														</div>
													))}
												</section>
											)}
											{!state.branches?.length && <p>{t.empty}</p>}
											{state.branches?.map((b) => (
												<section key={b.name}>
													<h2>{b.name}</h2>
													<dl>
														{Object.entries({
															revenueGrosz: money(b.revenueGrosz),
															labourGrosz: money(b.labourGrosz),
															share: share(b.share),
															approvedHours: b.approvedHours.toLocaleString(
																lang,
																{ maximumFractionDigits: 2 },
															),
															forecast: money(b.forecast),
														}).map(([k, v]) => (
															<div key={k}>
																<dt>{t[k]}</dt>
																<dd>{v}</dd>
															</div>
														))}
													</dl>
												</section>
											))}
										</>
									)}
									{manage && form("location", field("name"))}
								</>
							)}
							{tab === "team" && (
								<>
									<section>
										<h2>{t.teamTitle}</h2>
										{!state.employees?.length && t.empty}
										{state.employees?.map((p) => (
											<div key={p.id}>
												<b>{p.name}</b> {p.position}
												{state.contracts
													.filter((c) => c.employeeId === p.id)
													.map((c) => (
														<small key={c.id}>
															{c.kind} · {money(c.hourlyGrosz)} · {c.start} –{" "}
															{c.end ?? "…"}
														</small>
													))}
											</div>
										))}
									</section>
									{hr && (
										<>
											{form(
												"employee",
												<>
													{site}
													{field("name")}
													{field("email", "email")}
													{field("position")}
													{field("skills", "text", false)}
												</>,
											)}
											{form(
												"contract",
												<>
													{staff}
													{field("kind")}
													{field("start", "date")}
													{field("end", "date", false)}
													{field("hourlyGrosz")}
												</>,
											)}
										</>
									)}
								</>
							)}
							{tab === "schedule" && (
								<>
									{manage && form("shift", period)}
									{(manage || role === "employee") &&
										form("unavailable", period)}
									{state.blocks.map((b) => (
										<div key={b.id}>
											{t.block} · {worker(b.employeeId)} · {when(b.start)} –{" "}
											{b.end && when(b.end)}
										</div>
									))}
									{state.offers.map((o) => (
										<section key={o.id}>
											{o.position} · {when(o.start)} – {when(o.end)}
											{role === "employee" && (
												<button
													type="button"
													onClick={() => act("claim", { id: o.id })}
												>
													{t.claim}
												</button>
											)}
											{manage && (
												<>
													{o.candidateId && (
														<button
															type="button"
															onClick={() => act("approveCover", { id: o.id })}
														>
															{t.approveCover} · {worker(o.candidateId)}
														</button>
													)}
													<button
														type="button"
														onClick={() => act("rejectCover", { id: o.id })}
													>
														{t.rejectCover}
													</button>
												</>
											)}
										</section>
									))}
									<section>
										{!state.shifts.length && t.empty}
										{state.shifts.map((s) => (
											<div key={s.id}>
												<b>{worker(s.employeeId)}</b>
												{when(s.start)} – {s.end && when(s.end)}{" "}
												<small>{s.published ? t.published : t.draft}</small>
												{s.missingContract && (
													<small className="bad">{t.noContract}</small>
												)}
												{s.published &&
													(role === "employee" || manage) &&
													Date.parse(s.start) > Date.now() && (
														<button
															type="button"
															onClick={() => act("offer", { id: s.id })}
														>
															{t.offer}
														</button>
													)}
												{manage && !s.published && (
													<button
														type="button"
														onClick={() => act("publish", { id: s.id })}
													>
														{t.publish}
													</button>
												)}
											</div>
										))}
									</section>
								</>
							)}
							{tab === "time" && (
								<>
									{(manage || role === "employee") && (
										<>
											{form("clockIn", staff)}
											{form(
												"clockOut",
												<>
													{staff}
													{field("breakMinutes", "number")}
												</>,
											)}
										</>
									)}
									<section>
										{!state.hours.length && t.empty}
										{state.hours.map((h) => (
											<div key={h.id}>
												<b>{worker(h.employeeId)}</b>
												{when(h.start)} – {h.end ? when(h.end) : t.live} ·{" "}
												{h.approved ? t.approved : t.pending}
												{hr && !h.approved && h.end && (
													<button
														type="button"
														onClick={() => act("approve", { id: h.id })}
													>
														{t.approve}
													</button>
												)}
											</div>
										))}
									</section>
									{finance && (
										<button type="button" onClick={exportHours}>
											{t.export}
										</button>
									)}
								</>
							)}
							{tab === "leave" && (
								<>
									{(hr || role === "employee") && form("absence", period)}
									<section>
										{!state.leaves.length && t.empty}
										{state.leaves.map((l) => (
											<div key={l.id}>
												<b>{worker(l.employeeId)}</b>
												{when(l.start)} – {l.end && when(l.end)} · {t[l.status]}
												{hr &&
													l.status === "pending" &&
													["approved", "rejected"].map((status) => (
														<button
															type="button"
															key={status}
															onClick={() =>
																act("decideLeave", { id: l.id, status })
															}
														>
															{status === "approved" ? t.approve : t.reject}
														</button>
													))}
											</div>
										))}
									</section>
								</>
							)}
							{tab === "profit" && finance && (
								<>
									<p>{t.salesHint}</p>
									<code>externalId,at,grossGrosz,currency</code>
									{form(
										"sales",
										<>
											{site}
											<label>
												{t.csv}
												<input
													type="file"
													accept=".csv"
													required
													onChange={(e) => parse(e.target.files?.[0])}
												/>
											</label>
											{!!rows.length && (
												<section>
													<b>
														{t.preview} · {rows.length}
													</b>
													{rows.slice(0, 5).map((r) => (
														<div key={r.externalId}>
															{r.externalId} · {when(r.at)} ·{" "}
															{money(r.grossGrosz)}
														</div>
													))}
												</section>
											)}
										</>,
									)}
									{form(
										"scenario",
										<>
											{field("name")}
											{field("minutes", "number")}
											{field("hourlyGrosz")}
											{field("revenueGrosz")}
										</>,
									)}
									{state.scenarios?.map((s) => (
										<section key={s.id}>
											<b>{s.name}</b> · {t.labourGrosz}{" "}
											{money(s.result.labourGrosz)} · {share(s.result.share)}
										</section>
									))}
								</>
							)}
							{tab === "settings" && (
								<>
									{role === "owner" && (
										<>
											<p>{t.inviteNote}</p>
											{form(
												"invite",
												<>
													{field("email", "email")}
													{select(
														"role",
														[
															"admin",
															"hr",
															"employee",
															"accountant",
															"auditor",
														].map((r) => ({ id: r, name: t[r] })),
													)}
												</>,
											)}
											<section>
												{state.members.map((m) => (
													<div key={m.id}>
														{m.name} · {t[m.role]}
														{m.role !== "owner" && (
															<button
																type="button"
																onClick={() => {
																	if (confirm(t.confirm))
																		void act("revoke", { id: m.id });
																}}
															>
																{t.revoke}
															</button>
														)}
													</div>
												))}
											</section>
										</>
									)}
									<section>
										<h2>{t.audit}</h2>
										{state.history.map((h) => (
											<div key={h.id}>
												{when(h.at)} · {t[h.action] ?? h.action}
											</div>
										))}
									</section>
								</>
							)}
						</article>
					)}
				</fieldset>
			)}
			<footer>
				<a href="/">{t.service}</a>
			</footer>
		</main>
	);
}
