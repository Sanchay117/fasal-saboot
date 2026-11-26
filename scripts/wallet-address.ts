/** Print the agent wallet's public address and its test USDC balance. Never prints the key. */
import { createPublicClient, erc20Abi, formatUnits, http } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { baseSepolia } from "viem/chains";
import { NETWORKS, WRONG_FAUCET_NETWORKS, type NetworkName } from "../lib/config.js";

const key = process.env.EVM_PRIVATE_KEY;
if (!key || !/^0x[0-9a-fA-F]{64}$/.test(key)) {
  console.error("No testnet wallet found. Run `npm run wallet:new` first.");
  process.exit(1);
}
const network = (process.env.TELEGRAPH_NETWORK ?? "base-sepolia") as NetworkName;
const net = NETWORKS[network];
if (!net) {
  console.error(`TELEGRAPH_NETWORK must be one of: ${Object.keys(NETWORKS).join(", ")}`);
  process.exit(1);
}

const address = privateKeyToAccount(key as `0x${string}`).address;
console.log(`Address: ${address}`);
console.log(`Network: ${net.label}`);

async function usdcOn(rpc: string | undefined, usdc: `0x${string}`): Promise<number> {
  const client = createPublicClient({ chain: baseSepolia, transport: http(rpc) });
  const raw = await client.readContract({ address: usdc, abi: erc20Abi, functionName: "balanceOf", args: [address] });
  return Number(formatUnits(raw, 6));
}

let balance: number | null = null;
try {
  balance = await usdcOn(undefined, net.usdc);
  console.log(`Test USDC: ${balance.toFixed(2)} (about ${Math.floor(balance / 0.01)} checks)`);
} catch {
  console.log("Test USDC: could not read the balance right now. Try again in a minute.");
}

if (balance === 0) {
  for (const wrong of WRONG_FAUCET_NETWORKS) {
    const elsewhere = await usdcOn(wrong.rpc, wrong.usdc).catch(() => 0);
    if (elsewhere > 0) {
      console.log(
        `\nThis wallet has ${elsewhere.toFixed(2)} test USDC on ${wrong.label}, which Telegraph does not accept.` +
          `\nGo back to https://faucet.circle.com, choose Base Sepolia, and request again for the same address.`,
      );
    }
  }
}
