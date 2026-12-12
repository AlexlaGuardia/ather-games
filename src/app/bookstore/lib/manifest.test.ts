// Bookstore shelf grouping (M569) — run with: npx tsx src/app/bookstore/lib/manifest.test.ts
import { groupByWork, spiritTalesSeries, shelfReady, PUBLISHED_IDS, type Book } from "./manifest";

let fails = 0;
function ok(cond: boolean, msg: string) {
  if (!cond) { fails++; console.error("FAIL", msg); } else console.log("ok  ", msg);
}

const book = (id: number, work = "spirit-tales"): Book => ({
  id, work, title: `b${id}`, cover: `/listen/c${id}.png`, voice: "v",
  chapters: [{ n: 1, title: "c", file: "/listen/x.mp3", duration_seconds: 10 }],
});

// manifest order deliberately scrambled
const books = [book(403), book(11), book(301), book(101, "secrets-of-athernyx"), book(201), book(1), book(206), book(405), book(2)];
const g = groupByWork(books);
ok(JSON.stringify(g.map((x) => x.key)) ===
  JSON.stringify(["secrets-of-athernyx", "spirit-tales:bonn", "spirit-tales:benji", "spirit-tales:tess", "spirit-tales:otto"]),
  "shelf order: Secrets, Bonn, Benji, Tess, Otto");
ok(JSON.stringify(g.map((x) => x.label)) === JSON.stringify(["Secrets of Athernyx", "Bonn", "Benji", "Tess", "Otto"]),
  "series headings are the series names only");
ok(g[1].workLabel === "Spirit Tales", "series shelf carries the Spirit Tales work label");
ok(JSON.stringify(g[1].books.map((b) => b.id)) === "[1,2,11]", "Bonn in id order");
ok(JSON.stringify(g[2].books.map((b) => b.id)) === "[201,206]", "Benji in id order");
ok(JSON.stringify(g[4].books.map((b) => b.id)) === "[403,405]", "Otto in id order");
ok(groupByWork([book(1001, "spirit-tales-es")])[0].key === "spirit-tales-es", "other works keep their own shelf");

ok(spiritTalesSeries(99)?.key === "bonn" && spiritTalesSeries(250)?.key === "benji" && spiritTalesSeries(150) === null, "series ranges");

ok(!shelfReady({ cover: "spirit-tales-cover-pending.png", chapters: [1] }), "pending cover kept off");
ok(!shelfReady({ cover: null, chapters: [1] }), "missing cover kept off");
ok(!shelfReady({ cover: "x.png", chapters: [] }), "no narration kept off");
ok(shelfReady({ cover: "spirit-tales-otto-3-cover.png", chapters: [1] }), "real cover + narration on");

// The published set (M569 brief): ready ids in, cover-pending ids out.
const READY = [101, 1, 2, 3, 4, 5, 11, 201, 203, 204, 205, 206, 301, 302, 303, 304, 403, 404, 405];
const PENDING = [6, 7, 8, 9, 10, 202, 207, 305, 401, 402, 406, 407];
ok(READY.every((id) => PUBLISHED_IDS.has(id)), "every ready id published");
ok(PENDING.every((id) => !PUBLISHED_IDS.has(id)), "no pending id published");
ok(PUBLISHED_IDS.size === READY.length, `published set is exactly the ready set (${PUBLISHED_IDS.size})`);

if (fails) { console.error(`${fails} FAILED`); process.exit(1); }
console.log("ALL PASS");
