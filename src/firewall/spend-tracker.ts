// Deterministic in-memory rolling spend tracker — no ML, no anomaly detection,
// just a cap check (matches the PRD's explicit non-goal on ML-based firewalls).
//
// v1 simplification: seeded once at boot from the audit topic (already
// windowed by the caller), then accumulates for the life of the process
// without per-entry decay. Good enough for a hackathon demo session; a
// real rolling window would re-check entry timestamps on every read.
export class SpendTracker {
  private readonly spend = new Map<string, number>();

  constructor(seed?: Map<string, number>) {
    if (seed) for (const [payer, amount] of seed) this.spend.set(payer, amount);
  }

  get(payer: string): number {
    return this.spend.get(payer) ?? 0;
  }

  record(payer: string, amountTinybar: number): void {
    this.spend.set(payer, this.get(payer) + amountTinybar);
  }
}
