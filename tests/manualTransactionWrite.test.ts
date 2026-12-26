import { beforeEach, describe, expect, it, vi } from "vitest";
import { localUpsert } from "../src/app/lib/localDb";
import { loadFromCache, saveToCache } from "../src/app/lib/localCache";

vi.mock("../src/app/lib/localCache", () => ({
  loadFromCache: vi.fn(),
  saveToCache: vi.fn(),
}));

const income = { id: "income-test", amount: 1250.5, type: "income", date: "2026-11-28" };
const options = { confirmWrite: true };

describe("confirmed manual transaction storage", () => {
  beforeEach(() => vi.resetAllMocks());

  it("waits for storage and retains the saved income and its date", async () => {
    vi.mocked(loadFromCache).mockResolvedValue([]);
    let completeWrite!: () => void;
    vi.mocked(saveToCache).mockImplementation(() => new Promise<void>((resolve) => { completeWrite = resolve; }));

    const saved = vi.fn();
    const write = localUpsert("transactions", income, options).then(saved);
    await vi.waitFor(() => expect(saveToCache).toHaveBeenCalledWith("transactions", [expect.objectContaining(income)], options));
    expect(saved).not.toHaveBeenCalled();

    completeWrite();
    await write;
    expect(saved).toHaveBeenCalledWith(expect.objectContaining(income));
  });

  it("reports a failed write to the caller", async () => {
    vi.mocked(loadFromCache).mockResolvedValue([]);
    vi.mocked(saveToCache).mockRejectedValue(new Error("Storage unavailable"));
    await expect(localUpsert("transactions", income, options)).rejects.toThrow("Storage unavailable");
  });

  it("does not overwrite the ledger when its existing records cannot be read", async () => {
    vi.mocked(loadFromCache).mockRejectedValue(new Error("Cannot read ledger"));
    await expect(localUpsert("transactions", income, options)).rejects.toThrow("Cannot read ledger");
    expect(saveToCache).not.toHaveBeenCalled();
  });
});

