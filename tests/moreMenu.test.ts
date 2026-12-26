import { describe, it, expect } from "vitest";
import { SCREEN_IDS, TAB_SCREENS } from "../src/app/components/types";
import { MORE_GROUPS, searchMore } from "../src/app/lib/moreMenu";

const items = MORE_GROUPS.flatMap((g) => g.items);

describe("moreMenu", () => {
  it("lists only routed screens, each once", () => {
    const ids = items.map((i) => i.id);
    expect(ids.filter((id) => !SCREEN_IDS.includes(id))).toEqual([]);
    expect(new Set(ids).size).toBe(ids.length);
  });
  it("reaches every screen that is not a tab (More opens from the avatar; goals and sip open buckets and investments)", () => {
    const hidden = SCREEN_IDS.filter((id) => !TAB_SCREENS.includes(id) && id !== "figma" && id !== "profile" && id !== "goals" && id !== "sip" && id !== "family-view" && !items.some((i) => i.id === id));
    expect(hidden).toEqual([]);
  });
  it("has six groups with plain labels", () => {
    expect(MORE_GROUPS.map((g) => g.key)).toEqual(["plan", "borrowing", "wealth", "insights", "home", "settings"]);
    expect(items.find((i) => i.id === "networth")?.label).toBe("Net worth");
    expect(items.every((i) => !/Command Center|Detector|Monitor|Engine|Shield/.test(i.label))).toBe(true);
  });
  it("searches labels and old names, safely", () => {
    expect(searchMore("gold").map((i) => i.id)).toEqual(["gold"]);
    expect(searchMore("COMMAND").map((i) => i.id)).toEqual(["networth"]);
    expect(searchMore("")).toEqual([]);
    expect(searchMore("   ")).toEqual([]);
    expect(searchMore("(").map((i) => i.id)).toEqual(["fire"]); // a literal bracket, never a pattern
    expect(searchMore("[a-z")).toEqual([]);
    expect(searchMore("\\")).toEqual([]);
  });
});
