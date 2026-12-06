import { secureChunkedStorage } from "../lib/secureStorage";

describe("secure chunked session storage", () => {
  it("round-trips values larger than the 2 KB SecureStore limit", async () => {
    const big = "x".repeat(5000) + "END";
    await secureChunkedStorage.setItem("sb-auth-token", big);
    const store = (globalThis as unknown as { __secureStore: Map<string, string> }).__secureStore;
    expect(store.get("sb-auth-token.n")).toBe("3");
    expect([...store.values()].every((v) => v.length <= 1800)).toBe(true);
    expect(await secureChunkedStorage.getItem("sb-auth-token")).toBe(big);
  });
  it("removes every chunk and returns null afterwards", async () => {
    await secureChunkedStorage.setItem("k", "a".repeat(4000));
    await secureChunkedStorage.removeItem("k");
    expect(await secureChunkedStorage.getItem("k")).toBeNull();
    const store = (globalThis as unknown as { __secureStore: Map<string, string> }).__secureStore;
    expect([...store.keys()].some((k) => k.startsWith("k."))).toBe(false);
  });
});
