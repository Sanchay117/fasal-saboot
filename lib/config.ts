export const TELEGRAPH_NODE = "https://devnode.telegraphprotocol.com";

/** Exact live intent names, read from GET /engine/v1/intents on 2026-11-16. */
export const INTENT = {
  pastWeather: "WEATHER_FORECAST_VERIFY_GENERAL",
  stormAlert: "STORM_ALERT_GENERAL",
  satellite: "SATELLITE_IMAGERY_ANALYSIS_GENERAL",
} as const;

export type NetworkName = "base-sepolia";

/**
 * Test networks the agent can pay per request on, with their test USDC contracts.
 * On 2026-11-22, and again on 2026-11-27, the node's payment challenge offered per-request
 * payment only on Base Sepolia and Solana Devnet; Ethereum Sepolia was escrow-only. There is
 * no mainnet entry on purpose: see "Mainnet readiness" in the README.
 */
export const NETWORKS: Record<NetworkName, { caip2: `${string}:${string}`; usdc: `0x${string}`; label: string; explorer: string }> = {
  "base-sepolia": {
    caip2: "eip155:84532",
    usdc: "0x036CbD53842c5426634e7929541eC2318f3dCF7e",
    label: "Base Sepolia (testnet)",
    explorer: "https://sepolia.basescan.org",
  },
};

/** A block-explorer link for a payment, from the chain id in Telegraph's receipt. */
export function paymentLink(chain: string | undefined, tx: string | undefined): string | undefined {
  if (!tx || !/^0x[0-9a-fA-F]{64}$/.test(tx)) return undefined;
  const net = Object.values(NETWORKS).find((n) => n.caip2 === chain);
  return net ? `${net.explorer}/tx/${tx}` : undefined;
}

/**
 * Circle's faucet also hands out test USDC on these networks. Telegraph does not take
 * it, so the wallet check warns when funds landed on one of them by mistake.
 */
export const WRONG_FAUCET_NETWORKS: Array<{ label: string; rpc: string; usdc: `0x${string}` }> = [
  { label: "Ethereum Sepolia", rpc: "https://ethereum-sepolia-rpc.publicnode.com", usdc: "0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238" },
  { label: "Arbitrum Sepolia", rpc: "https://sepolia-rollup.arbitrum.io/rpc", usdc: "0x75faf114eafb1BDbe2F0316DF893fd58CE46AA4d" },
  { label: "OP Sepolia", rpc: "https://sepolia.optimism.io", usdc: "0x5fd84259d66Cd46123540766Be93DFE6D43130D7" },
];

/** Most the agent may spend on one notice. Each check costs about $0.01. */
export const DEFAULT_SPEND_CAP_USD = 0.06;

/** Most a single payment may be, in 6-decimal USDC units (50000 = $0.05). */
export const MAX_PER_PAYMENT_UUSDC = "50000";

/** Hours a farmer has to report a local calamity under the crop insurance scheme. */
export const REPORTING_WINDOW_HOURS = 72;

/** Where a farmer can send the notice. */
export const HELPLINE = "14447";
