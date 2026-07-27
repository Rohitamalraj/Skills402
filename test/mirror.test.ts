import { describe, it, expect, vi } from "vitest";
import { readTopicMessages } from "../src/hcs/mirror.js";

const b64 = (obj: unknown) => Buffer.from(JSON.stringify(obj)).toString("base64");

describe("readTopicMessages", () => {
  it("decodes base64 messages and parses JSON", async () => {
    const fetchImpl = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        messages: [{ message: b64({ hello: "world" }) }],
        links: { next: null },
      }),
    });

    const result = await readTopicMessages("hedera:testnet", "0.0.123", fetchImpl as unknown as typeof fetch);
    expect(result).toEqual([{ hello: "world" }]);
  });

  it("skips malformed (non-JSON) messages instead of failing", async () => {
    const fetchImpl = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        messages: [
          { message: Buffer.from("not json").toString("base64") },
          { message: b64({ ok: true }) },
        ],
        links: { next: null },
      }),
    });

    const result = await readTopicMessages("hedera:testnet", "0.0.123", fetchImpl as unknown as typeof fetch);
    expect(result).toEqual([{ ok: true }]);
  });

  it("follows pagination via links.next", async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          messages: [{ message: b64({ page: 1 }) }],
          links: { next: "/api/v1/topics/0.0.123/messages?page=2" },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          messages: [{ message: b64({ page: 2 }) }],
          links: { next: null },
        }),
      });

    const result = await readTopicMessages("hedera:testnet", "0.0.123", fetchImpl as unknown as typeof fetch);
    expect(result).toEqual([{ page: 1 }, { page: 2 }]);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it("throws on a non-ok mirror node response", async () => {
    const fetchImpl = vi.fn().mockResolvedValue({ ok: false, status: 500 });
    await expect(
      readTopicMessages("hedera:testnet", "0.0.123", fetchImpl as unknown as typeof fetch),
    ).rejects.toThrow(/500/);
  });
});
