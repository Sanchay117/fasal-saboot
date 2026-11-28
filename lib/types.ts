/** Causes of loss a farmer can report: the local calamities PMFBY covers. */
export type Peril = "inundation" | "cloudburst" | "hailstorm" | "post_harvest_rain";

export interface Place {
  /** Village or nearest town, as the farmer names it. */
  name: string;
  district?: string;
  state?: string;
  lat: number;
  lon: number;
}

export interface ClaimInput {
  place: Place;
  crop: string;
  /** Day the damage happened, YYYY-MM-DD, India time. */
  lossDate: string;
  peril: Peril;
}

/** The receipt Telegraph returns for a delivered, paid request. */
export interface TelegraphReceipt {
  receipt_hash: string;
  rail?: string;
  payer?: string;
  miner?: string;
  intent?: string;
  amount_uusdc?: string;
  epoch_id?: number;
  settlement?: string;
  chain?: string;
  tx_hash?: string;
  timestamp?: number;
}

/** One answer from a Telegraph seller. `quotedOnly` means nothing was bought (dry run). */
export interface PaidAnswer {
  intent: string;
  params: Record<string, unknown>;
  sellerId: string;
  sellerName: string;
  result: Record<string, unknown> | null;
  resultShape: "intent" | "raw" | "none";
  fieldStatus?: Record<string, string>;
  costUsd: number;
  signalHash?: string;
  receipt?: TelegraphReceipt;
  /** Where the seller says its data came from, read from the public signal record. */
  source?: string;
  quotedOnly?: boolean;
}

export interface AskOptions {
  /** Ask one named seller instead of letting Telegraph route the request. */
  sellerId?: string;
  /** Called before trying a fresh payment after a refused one. */
  onRetry?: (attempt: number) => void;
}

export interface TelegraphClient {
  ask(intent: string, params: Record<string, unknown>, opts?: AskOptions): Promise<PaidAnswer>;
  /** Seller ids that serve an intent, in the order the node lists them. */
  sellers(intent: string): Promise<string[]>;
}

/** One day of free reference weather at the farmer's exact coordinates. */
export interface ReferenceDay {
  date: string;
  rainMm: number | null;
  /** "NASA POWER" when it has published the day, otherwise "Open-Meteo". */
  source: string;
}

export interface ReferenceWeather {
  days(lat: number, lon: number, from: string, to: string): Promise<ReferenceDay[]>;
}

export type CheckStatus =
  | "agrees" // matches an independent free reference
  | "same_source" // seller and reference use the same data, so it could not be checked independently
  | "disagrees" // tells a different story from an independent reference; kept, with both figures shown
  | "unreadable" // the seller's answer had no usable value
  | "informational" // nothing to compare it against
  | "failed" // the request failed
  | "quoted"; // dry run: priced, not bought

export interface EvidenceCheck {
  step: number;
  /** Plain-language reason the agent bought this. */
  why: string;
  intent: string;
  params: Record<string, unknown>;
  sellerId: string;
  sellerName: string;
  status: CheckStatus;
  /** What the seller said, in one line. */
  summary: string;
  rainMm?: number | null;
  referenceRainMm?: number | null;
  sellerSource?: string;
  referenceSource?: string;
  /** For an "agrees" rain check: a close match, or two different figures that are both light rain or less. */
  agreement?: "close" | "both_light";
  /** For an "agrees" rain check: true only when the seller named its source and it isn't the reference's. */
  independent?: boolean;
  /** A failed request whose payment had already gone through, so its cent may be lost. */
  maybeCharged?: boolean;
  costUsd: number;
  signalHash?: string;
  receiptHash?: string;
  verifyUrl?: string;
  /** The on-chain payment for this answer, which anyone can look up in a block explorer. */
  paymentTx?: string;
  paymentUrl?: string;
  secondOpinionOf?: number;
}

export type VerdictLevel = "supports" | "weak" | "contradicts" | "cannot_confirm";

/** What the agent reports while it works, so a page can show each step as it happens. */
export type AgentEvent =
  | { type: "log"; line: string }
  | { type: "buying"; step: number; why: string; intent: string; secondOpinionOf?: number }
  | { type: "retry"; step: number; attempt: number }
  | { type: "check"; check: EvidenceCheck };

export interface EvidenceFile {
  input: ClaimInput;
  checks: EvidenceCheck[];
  reference: ReferenceDay[];
  verdict: { level: VerdictLevel; text: string };
  warnings: string[];
  totalCostUsd: number;
  spendCapUsd: number;
  /** What the agent did and why, in order. */
  log: string[];
  dryRun: boolean;
}
