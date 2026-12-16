export interface Env {
	DB: D1Database;
	ALLOWED_IDS: string;
	STATS_KEY: string;
}

const PIXEL = '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>';

// GitHub serves README images through its camo proxy, which caches them
// unless told not to. Without these headers most views would never reach us.
const NO_CACHE = {
	"Cache-Control": "no-cache, no-store, must-revalidate, max-age=0",
	Pragma: "no-cache",
	Expires: "0",
};

const MAX_DAYS = 365;

export default {
	async fetch(request: Request, env: Env): Promise<Response> {
		const url = new URL(request.url);

		if (request.method !== "GET" && request.method !== "HEAD") {
			return new Response("Method not allowed", { status: 405, headers: { Allow: "GET, HEAD" } });
		}

		switch (url.pathname) {
			case "/count.svg":
				return count(request, url, env);
			case "/stats":
				return stats(url, env);
			default:
				return new Response("Not found", { status: 404 });
		}
	},
} satisfies ExportedHandler<Env>;

async function count(request: Request, url: URL, env: Env): Promise<Response> {
	const id = url.searchParams.get("id") ?? "profile";

	if (request.method === "GET" && allowedIds(env).has(id)) {
		try {
			await env.DB.prepare(
				`INSERT INTO views (id, day, count) VALUES (?1, ?2, 1)
				 ON CONFLICT (id, day) DO UPDATE SET count = count + 1`,
			)
				.bind(id, today())
				.run();
		} catch (err) {
			// Never break the README image because of a storage error.
			console.error("count failed", err);
		}
	}

	return new Response(PIXEL, {
		headers: { "Content-Type": "image/svg+xml", ...NO_CACHE },
	});
}

async function stats(url: URL, env: Env): Promise<Response> {
	if (!env.STATS_KEY || !(await keysMatch(url.searchParams.get("key") ?? "", env.STATS_KEY))) {
		return json({ error: "unauthorized" }, 401);
	}

	const id = url.searchParams.get("id") ?? "profile";
	if (!allowedIds(env).has(id)) {
		return json({ error: "unknown id" }, 404);
	}

	const days = clamp(Number(url.searchParams.get("days") ?? 30), 1, MAX_DAYS);
	const since = today(-(days - 1));

	const [total, recent] = await env.DB.batch<{ day?: string; count: number }>([
		env.DB.prepare("SELECT COALESCE(SUM(count), 0) AS count FROM views WHERE id = ?1").bind(id),
		env.DB.prepare("SELECT day, count FROM views WHERE id = ?1 AND day >= ?2 ORDER BY day DESC").bind(id, since),
	]);

	return json({
		id,
		total: total.results[0]?.count ?? 0,
		days: recent.results,
	});
}

function allowedIds(env: Env): Set<string> {
	return new Set(env.ALLOWED_IDS.split(",").map((s) => s.trim()).filter(Boolean));
}

/** UTC date as YYYY-MM-DD, shifted by `offsetDays`. */
function today(offsetDays = 0): string {
	const d = new Date();
	d.setUTCDate(d.getUTCDate() + offsetDays);
	return d.toISOString().slice(0, 10);
}

function clamp(n: number, min: number, max: number): number {
	return Number.isFinite(n) ? Math.min(Math.max(Math.trunc(n), min), max) : min;
}

/** Constant-time comparison; hashing first makes both inputs the same length. */
async function keysMatch(given: string, expected: string): Promise<boolean> {
	const enc = new TextEncoder();
	const [a, b] = await Promise.all([
		crypto.subtle.digest("SHA-256", enc.encode(given)),
		crypto.subtle.digest("SHA-256", enc.encode(expected)),
	]);
	return crypto.subtle.timingSafeEqual(a, b);
}

function json(body: unknown, status = 200): Response {
	return new Response(JSON.stringify(body, null, 2), {
		status,
		headers: { "Content-Type": "application/json", ...NO_CACHE },
	});
}
