import { createPublicClient, getAddress, http, keccak256, toBytes } from "viem";
import { polygonAmoy } from "wagmi/chains";

export const AMOY_CHAIN_ID = 80002;
export const MAX_ORDER_POL = 0.05;

const EVM_ADDRESS_RE = /^0x[a-fA-F0-9]{40}$/;

export function isValidEvmAddress(addr?: string | null): addr is `0x${string}` {
  return Boolean(addr && EVM_ADDRESS_RE.test(addr.trim()));
}

export function toChecksumAddress(addr?: string | null): `0x${string}` | null {
  if (!isValidEvmAddress(addr)) return null;
  return getAddress(addr.trim().toLowerCase());
}

export function getAmoyRpcUrl(): string {
  return process.env.NEXT_PUBLIC_AMOY_RPC_URL || "https://rpc-amoy.polygon.technology/";
}

export function getEscrowAddress(): `0x${string}` | null {
  return toChecksumAddress(process.env.NEXT_PUBLIC_ESCROW_ADDRESS);
}

export function getRegistryAddress(): `0x${string}` | null {
  return toChecksumAddress(process.env.NEXT_PUBLIC_CREDENTIAL_REGISTRY_ADDRESS);
}

export function toBytes32Key(value: string): `0x${string}` {
  if (/^0x[a-fA-F0-9]{64}$/.test(value)) {
    return value as `0x${string}`;
  }
  return keccak256(toBytes(value));
}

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
    name: "markShipped",
    stateMutability: "nonpayable",
    inputs: [{ name: "orderId", type: "bytes32" }],
    outputs: [],
  },
  {
    type: "function",
    name: "confirmDelivery",
    stateMutability: "nonpayable",
    inputs: [{ name: "orderId", type: "bytes32" }],
    outputs: [],
  },
  {
    type: "function",
    name: "raiseDispute",
    stateMutability: "nonpayable",
    inputs: [{ name: "orderId", type: "bytes32" }],
    outputs: [],
  },
  {
    type: "function",
    name: "claimRefund",
    stateMutability: "nonpayable",
    inputs: [{ name: "orderId", type: "bytes32" }],
    outputs: [],
  },
  {
    type: "function",
    name: "escrows",
    stateMutability: "view",
    inputs: [{ name: "orderId", type: "bytes32" }],
    outputs: [
      { name: "buyer", type: "address" },
      { name: "seller", type: "address" },
      { name: "amount", type: "uint256" },
      { name: "createdAt", type: "uint64" },
      { name: "status", type: "uint8" },
    ],
  },
  {
    type: "function",
    name: "MAX_ORDER_CAP",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "uint256" }],
  },
  {
    type: "function",
    name: "REFUND_DELAY",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "uint256" }],
  },
] as const;

export const REGISTRY_ABI = [
  {
    type: "function",
    name: "owner",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "address" }],
  },
  {
    type: "function",
    name: "issuers",
    stateMutability: "view",
    inputs: [{ name: "issuer", type: "address" }],
    outputs: [
      { name: "active", type: "bool" },
      { name: "name", type: "string" },
      { name: "registeredAt", type: "uint256" },
    ],
  },
  {
    type: "function",
    name: "setIssuer",
    stateMutability: "nonpayable",
    inputs: [
      { name: "issuer", type: "address" },
      { name: "active", type: "bool" },
      { name: "name", type: "string" },
    ],
    outputs: [],
  },
  {
    type: "function",
    name: "recordCredential",
    stateMutability: "nonpayable",
    inputs: [
      { name: "credentialHash", type: "bytes32" },
      { name: "subjectHash", type: "bytes32" },
      { name: "expiresAt", type: "uint64" },
    ],
    outputs: [],
  },
  {
    type: "function",
    name: "revokeCredential",
    stateMutability: "nonpayable",
    inputs: [
      { name: "credentialHash", type: "bytes32" },
      { name: "reason", type: "string" },
    ],
    outputs: [],
  },
  {
    type: "function",
    name: "credentials",
    stateMutability: "view",
    inputs: [{ name: "credentialHash", type: "bytes32" }],
    outputs: [
      { name: "issuer", type: "address" },
      { name: "subjectHash", type: "bytes32" },
      { name: "issuedAt", type: "uint64" },
      { name: "expiresAt", type: "uint64" },
      { name: "revoked", type: "bool" },
      { name: "revocationReason", type: "string" },
    ],
  },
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

export const ESCROW_STATUS_LABELS = [
  "NONE",
  "FUNDED",
  "SHIPPED",
  "DELIVERED",
  "REFUNDED",
  "DISPUTED",
] as const;

export function createAmoyPublicClient() {
  return createPublicClient({
    chain: polygonAmoy,
    transport: http(getAmoyRpcUrl()),
  });
}

export async function readOnChainCredentialStatus(credentialId: string): Promise<{
  configured: boolean;
  recorded: boolean;
  valid: boolean;
  revoked: boolean;
  expired: boolean;
  issuer: string | null;
  revocationReason: string | null;
  error?: string;
}> {
  const registryAddress = getRegistryAddress();
  if (!registryAddress) {
    return {
      configured: false,
      recorded: false,
      valid: false,
      revoked: false,
      expired: false,
      issuer: null,
      revocationReason: null,
    };
  }
  try {
    const client = createAmoyPublicClient();
    const credHash = toBytes32Key(credentialId);
    const [rec, validity] = await Promise.all([
      client.readContract({
        address: registryAddress,
        abi: REGISTRY_ABI,
        functionName: "credentials",
        args: [credHash],
      }),
      client.readContract({
        address: registryAddress,
        abi: REGISTRY_ABI,
        functionName: "isCredentialValid",
        args: [credHash],
      }),
    ]);
    const recorded = Number(rec[2]) > 0;
    return {
      configured: true,
      recorded,
      valid: validity[0],
      revoked: validity[1],
      expired: validity[2],
      issuer: recorded ? rec[0] : null,
      revocationReason: recorded && rec[4] ? rec[5] : null,
    };
  } catch (err) {
    return {
      configured: true,
      recorded: false,
      valid: false,
      revoked: false,
      expired: false,
      issuer: null,
      revocationReason: null,
      error: err instanceof Error ? err.message : "Failed to query CredentialRegistry",
    };
  }
}
