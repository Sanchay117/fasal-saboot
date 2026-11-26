import { createPublicClient, erc20Abi, formatUnits, http } from "viem";
import { baseSepolia } from "viem/chains";
import { NETWORKS } from "./config.js";

/** Test USDC the agent wallet holds on Base Sepolia. */
export async function usdcBalance(address: `0x${string}`): Promise<number> {
  const client = createPublicClient({ chain: baseSepolia, transport: http() });
  const raw = await client.readContract({
    address: NETWORKS["base-sepolia"].usdc,
    abi: erc20Abi,
    functionName: "balanceOf",
    args: [address],
  });
  return Number(formatUnits(raw, 6));
}
