import { describe, expect, it } from "bun:test";
import { fetchAll } from "./fetch-all";

const fake = (total: number, cap: number) => async (from: number, to: number) => ({
  data: Array.from({ length: total }, (_, i) => i).slice(from, Math.min(to + 1, from + cap)),
  error: null,
});

describe("fetchAll", () => {
  it("returns every row past the page size", async () => {
    expect((await fetchAll(fake(2503, 1000))).length).toBe(2503);
  });
  it("still returns every row if the server sends smaller pages", async () => {
    expect((await fetchAll(fake(1200, 500))).length).toBe(1200);
  });
  it("throws instead of returning partial totals", async () => {
    await expect(fetchAll(async () => ({ data: null, error: new Error("x") }))).rejects.toThrow("x");
  });
});
