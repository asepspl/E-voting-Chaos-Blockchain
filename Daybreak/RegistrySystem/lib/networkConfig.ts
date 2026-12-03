// Network Configuration — Monad Testnet & Mainnet
// Monad Mainnet launched: November 24, 2025

export type NetworkType = "testnet" | "mainnet";

export interface NetworkInfo {
  id: number;
  name: string;
  rpc: string;
  explorerUrl: string;
  contractAddress: string;
  symbol: string;
  color: string;
  badgeColor: string;
  badgeBg: string;
}

export const NETWORKS: Record<NetworkType, NetworkInfo> = {
  mainnet: {
    id: 143,
    name: "Monad Mainnet",
    rpc: process.env.NEXT_PUBLIC_RPC_URL_MAINNET || '',
    explorerUrl: process.env.NEXT_PUBLIC_EXPLORER_URL_MAINNET || '',
    contractAddress: process.env.NEXT_PUBLIC_CONTRACT_ADDRESS_MAINNET || '',
    symbol: "MON",
    color: "#836ef9",  // Monad purple
    badgeColor: "#a78bfa",
    badgeBg: "rgba(131, 110, 249, 0.12)",
  },
  testnet: {
    id: 10143,
    name: "Monad Testnet",
    rpc: process.env.NEXT_PUBLIC_RPC_URL_TESTNET || '',
    explorerUrl: process.env.NEXT_PUBLIC_EXPLORER_URL_TESTNET || '',
    contractAddress: process.env.NEXT_PUBLIC_CONTRACT_ADDRESS_TESTNET || '',
    symbol: "MON",
    color: "#f59e0b",  // amber for testnet
    badgeColor: "#fbbf24",
    badgeBg: "rgba(245, 158, 11, 0.12)",
  },
};

// localStorage keys (shared between RegistrySystem and CredentialSystem)
export const LS_ACTIVE_NETWORK = "activeNetwork";
export const LS_TESTNET_ENABLED = "testnetEnabled";

export function getStoredActiveNetwork(): NetworkType {
  return "testnet";
}

export function getStoredTestnetEnabled(): boolean {
  return true;
}

export function saveActiveNetwork(network: NetworkType) {
  if (typeof window !== "undefined") {
    localStorage.setItem(LS_ACTIVE_NETWORK, "testnet");
  }
}

export function saveTestnetEnabled(enabled: boolean) {
  if (typeof window !== "undefined") {
    localStorage.setItem(LS_TESTNET_ENABLED, "true");
    localStorage.setItem(LS_ACTIVE_NETWORK, "testnet");
  }
}
