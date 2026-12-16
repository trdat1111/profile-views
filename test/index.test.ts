import { env } from "cloudflare:test";
import { exports } from "cloudflare:workers";
import { describe, expect, it } from "vitest";

const get = (path: string, init?: RequestInit) => exports.default.fetch(`https://example.com${path}`, init);

const stats = async (query = "") => {
	const res = await get(`/stats?key=test-key${query}`);
	expect(res.status).toBe(200);
	return (await res.json()) as { id: string; total: number; days: { day: string; count: number }[] };
};

describe("/count.svg", () => {
	it("returns an uncached 1x1 svg and counts the view", async () => {
		const res = await get("/count.svg");
		expect(res.status).toBe(200);
		expect(res.headers.get("Content-Type")).toBe("image/svg+xml");
		expect(res.headers.get("Cache-Control")).toContain("no-cache");
		expect(await res.text()).toContain('width="1"');

		await get("/count.svg?id=profile");
		const s = await stats();
		expect(s.total).toBe(2);
		expect(s.days).toEqual([{ day: new Date().toISOString().slice(0, 10), count: 2 }]);
	});

	it("ignores ids that are not allowed, but still returns the pixel", async () => {
		const res = await get("/count.svg?id=spam");
		expect(res.status).toBe(200);
		const { results } = await env.DB.prepare("SELECT * FROM views").all();
		expect(results).toEqual([]);
	});

	it("does not count HEAD requests", async () => {
		await get("/count.svg", { method: "HEAD" });
		expect((await stats()).total).toBe(0);
	});
});

describe("/stats", () => {
	it("rejects a missing or wrong key", async () => {
		expect((await get("/stats")).status).toBe(401);
		expect((await get("/stats?key=nope")).status).toBe(401);
	});

	it("rejects unknown ids", async () => {
		expect((await get("/stats?key=test-key&id=spam")).status).toBe(404);
	});

	it("sums all days for the total but only lists recent days", async () => {
		await env.DB.batch([
			env.DB.prepare("INSERT INTO views (id, day, count) VALUES ('profile', '2020-01-01', 40)"),
			env.DB.prepare("INSERT INTO views (id, day, count) VALUES ('profile', '2099-01-01', 2)"),
		]);
		const s = await stats("&days=7");
		expect(s.total).toBe(42);
		expect(s.days.map((d) => d.day)).toEqual(["2099-01-01"]);
	});
});

it("404s unknown paths and 405s other methods", async () => {
	expect((await get("/")).status).toBe(404);
	expect((await get("/count.svg", { method: "POST" })).status).toBe(405);
});
