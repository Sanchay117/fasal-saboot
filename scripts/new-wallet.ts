/**
 * Create a throwaway TESTNET wallet for the agent and save its key to .env.local.
 * The key is never printed. Only the public address is shown, so it is safe to share.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";

const FILE = ".env.local";
const existing = existsSync(FILE) ? readFileSync(FILE, "utf8") : "";

if (/^EVM_PRIVATE_KEY=0x[0-9a-fA-F]{64}\s*$/m.test(existing)) {
  console.error(`${FILE} already has a wallet. Run \`npm run wallet:address\` to see its address.`);
  process.exit(1);
}

const key = generatePrivateKey();
const address = privateKeyToAccount(key).address;
const rest = existing
  .split("\n")
  .filter((l) => !l.startsWith("EVM_PRIVATE_KEY="))
  .join("\n")
  .trim();
const body = [rest, `EVM_PRIVATE_KEY=${key}`, rest.includes("TELEGRAPH_NETWORK=") ? "" : "TELEGRAPH_NETWORK=base-sepolia"]
  .filter(Boolean)
  .join("\n");
writeFileSync(FILE, `${body}\n`, { mode: 0o600 });

console.log(`Testnet wallet created. Its key is saved in ${FILE} and was not printed.`);
console.log(`\nAddress: ${address}\n`);
console.log("Next: get free test USDC for this address on Base Sepolia at https://faucet.circle.com");
console.log("This wallet is for test money only. Never send real funds to it.");
