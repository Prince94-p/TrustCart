"use client";

import { createConfig, http, injected } from "wagmi";
import { polygonAmoy } from "wagmi/chains";

export const AMOY_CHAIN_ID = 80002;
export const MAX_ORDER_POL = 0.05;

export const wagmiConfig = createConfig({
  chains: [polygonAmoy],
  connectors: [injected()],
  transports: {
    [polygonAmoy.id]: http(
      process.env.NEXT_PUBLIC_AMOY_RPC_URL || "https://rpc-amoy.polygon.technology/"
    ),
  },
  ssr: true,
});

export const ESCROW_ABI = [
  {
    type: "function",
    name: "createEscrow",
    stateMutability: "payable",
    inputs: [
      { name: "orderId", type: "bytes32" },
      { name: "seller", type: "address" },
    ],
    outputs: [],
  },
  {
    type: "function",
    name: "confirmDelivery",
    stateMutability: "nonpayable",
    inputs: [{ name: "orderId", type: "bytes32" }],
    outputs: [],
  },
] as const;

export const REGISTRY_ABI = [
  {
    type: "function",
    name: "isCredentialValid",
    stateMutability: "view",
    inputs: [{ name: "credentialHash", type: "bytes32" }],
    outputs: [
      { name: "valid", type: "bool" },
      { name: "revoked", type: "bool" },
      { name: "expired", type: "bool" },
    ],
  },
] as const;
