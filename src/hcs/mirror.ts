export type FetchFn = typeof fetch;

export const mirrorNodeBaseUrl = (hederaNetwork: string): string => {
  const network = hederaNetwork.split(":")[1] ?? "testnet";
  return `https://${network}.mirrornode.hedera.com`;
};

interface ChunkInfo {
  initial_transaction_id: { account_id: string; transaction_valid_start: string; nonce?: number };
  number: number;
  total: number;
}

interface MirrorMessage {
  message: string; // base64, possibly one chunk of a larger message
  chunk_info?: ChunkInfo;
}

interface MirrorMessagesResponse {
  messages: MirrorMessage[];
  links: { next: string | null };
}

const tryParse = (buf: Buffer, out: unknown[]): void => {
  try {
    out.push(JSON.parse(buf.toString("utf-8")));
  } catch {
    // skip malformed messages
  }
};

// Reads every message on an HCS topic via the Mirror Node REST API (not
// eth_getLogs — Hedera's JSON-RPC caps that to a 7-day window; topic message
// reads have no such cap). Messages over ~1024 bytes are auto-split by the
// SDK into multiple chunked submits, so chunks sharing an initial transaction
// id are reassembled in order before JSON-parsing. Malformed/non-JSON
// messages are skipped rather than failing the whole read.
export const readTopicMessages = async (
  hederaNetwork: string,
  topicId: string,
  fetchImpl: FetchFn = fetch,
): Promise<unknown[]> => {
  const base = mirrorNodeBaseUrl(hederaNetwork);
  const parsed: unknown[] = [];
  const pendingChunks = new Map<string, { parts: Array<Buffer | undefined> }>();
  let url: string | null = `${base}/api/v1/topics/${topicId}/messages?limit=100&order=asc`;

  while (url) {
    const res = await fetchImpl(url);
    if (!res.ok) throw new Error(`Mirror node error ${res.status} reading topic ${topicId}`);
    const body = (await res.json()) as MirrorMessagesResponse;
    for (const m of body.messages) {
      const buf = Buffer.from(m.message, "base64");
      if (!m.chunk_info) {
        tryParse(buf, parsed);
        continue;
      }

      const { initial_transaction_id, number, total } = m.chunk_info;
      const key = `${initial_transaction_id.account_id}-${initial_transaction_id.transaction_valid_start}-${initial_transaction_id.nonce ?? 0}`;
      const entry = pendingChunks.get(key) ?? { parts: Array.from<Buffer | undefined>({ length: total }) };
      entry.parts[number - 1] = buf;
      pendingChunks.set(key, entry);

      if (entry.parts.length === total && entry.parts.every((p) => p !== undefined)) {
        tryParse(Buffer.concat(entry.parts as Buffer[]), parsed);
        pendingChunks.delete(key);
      }
    }
    url = body.links?.next ? `${base}${body.links.next}` : null;
  }

  return parsed;
};
