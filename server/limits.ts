/**
 * Simple in-memory limits that keep strangers from draining the shared test wallet.
 * On a serverless host each instance keeps its own counts, so these are soft limits;
 * the per-notice spending cap in the agent is the hard one.
 */
export interface Limiter {
  /** Records a run if allowed. Returns a reason when it is not. */
  take(key: string, now?: number): string | null;
}

export function createLimiter(opts: { perKeyPerHour: number; totalPerDay: number }): Limiter {
  const HOUR = 60 * 60 * 1000;
  const DAY = 24 * HOUR;
  const byKey = new Map<string, number[]>();
  let all: number[] = [];

  return {
    take(key, now = Date.now()) {
      all = all.filter((t) => now - t < DAY);
      if (all.length >= opts.totalPerDay) {
        return "The demo has reached today's limit of paid checks. Please try again tomorrow.";
      }
      const mine = (byKey.get(key) ?? []).filter((t) => now - t < HOUR);
      if (mine.length >= opts.perKeyPerHour) {
        const waitMin = Math.ceil((HOUR - (now - mine[0]!)) / 60000);
        return `You have used this demo ${mine.length} times in the last hour. Please try again in about ${waitMin} minutes.`;
      }
      mine.push(now);
      byKey.set(key, mine);
      all.push(now);
      return null;
    },
  };
}
