import { expect, test } from "vitest";
import { CACHE_VERSION, clearCache, openCache, ownerOf } from "./cache.ts";

function memory(room = Infinity) {
  const map = new Map<string, string>();
  const used = () => [...map.values()].reduce((sum, value) => sum + value.length, 0);
  return {
    map,
    get: (key: string) => map.get(key) ?? null,
    set: (key: string, value: string) => {
      if (used() - (map.get(key)?.length ?? 0) + value.length > room) throw new Error("full");
      map.set(key, value);
    },
    remove: (key: string) => void map.delete(key),
  };
}
const limits = { size: 10_000, counts: { "pull:": 2 } };
const token = "github_pat_made_up_for_tests";

test("serves what was saved to the same token only, and never stores the token", () => {
  const store = memory();
  openCache(store, ownerOf(token), limits).write("list", [1], 5);
  expect(openCache(store, ownerOf(token), limits).read("list")).toEqual({ value: [1], at: 5 });
  expect(JSON.stringify([...store.map])).not.toContain(token);
  expect(openCache(store, ownerOf(`${token}2`), limits).read("list")).toBeUndefined();
  expect([...store.map.keys()]).toEqual(["cache:index"]);
});

test("a handle from before a clear saves nothing", () => {
  const store = memory();
  const cache = openCache(store, "a", limits);
  cache.write("list", [1], 5);
  clearCache(store);
  cache.write("list", [2], 6);
  expect(store.map.size).toBe(0);
});

test("discards another version", () => {
  const store = memory();
  openCache(store, "a", limits).write("list", [1], 5);
  const index = store.get("cache:index")!;
  store.set("cache:index", index.replace(`"version":${CACHE_VERSION}`, '"version":0'));
  expect(openCache(store, "a", limits).read("list")).toBeUndefined();
});

test("keeps the most recently used, within the count, the size and the device's room", () => {
  const counted = openCache(memory(), "a", limits);
  counted.write("pull:1", 1, 0);
  counted.write("pull:2", 2, 0);
  counted.read("pull:1");
  counted.write("pull:3", 3, 0);
  expect([1, 2, 3].map((n) => counted.read(`pull:${n}`)?.value)).toEqual([1, undefined, 3]);

  // The limit in one case, the device's own room in the other.
  for (const [room, size] of [[Infinity, 250], [380, 10_000]] as const) {
    const bounded = openCache(memory(room), "a", { size, counts: {} });
    bounded.write("one", "x".repeat(150), 0);
    bounded.write("two", "y".repeat(150), 0);
    expect(bounded.read("one")).toBeUndefined();
    expect(bounded.read("two")).toBeDefined();
  }
});

test("gives up pull request pages before the list", () => {
  const cache = openCache(memory(), "a", { size: 450, counts: {}, first: ["pull:"] });
  cache.write("page:", "x".repeat(150), 0);
  cache.write("pull:1", "y".repeat(150), 0);
  cache.write("pull:2", "z".repeat(150), 0);
  expect(["page:", "pull:1", "pull:2"].map((key) => !!cache.read(key))).toEqual([true, false, true]);
});

test("does not save a page that only fits without the list", () => {
  const cache = openCache(memory(), "a", { size: 450, counts: {}, first: ["pull:"] });
  cache.write("page:", "x".repeat(150), 0);
  cache.write("pull:1", "y".repeat(300), 0);
  expect(["page:", "pull:1"].map((key) => !!cache.read(key))).toEqual([true, false]);
});
