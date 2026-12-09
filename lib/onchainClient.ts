"use client";

import type { PublicClient } from "viem";
import {
  AMOY_CHAIN_ID,
  ESCROW_ABI,
  REGISTRY_ABI,
  getEscrowAddress,
  getRegistryAddress,
  toBytes32Key,
} from "./contracts";

export type EscrowAction = "SHIPPED" | "DELIVERED" | "DISPUTED" | "REFUNDED";

const ESCROW_FN_BY_ACTION: Record<
  EscrowAction,
  "markShipped" | "confirmDelivery" | "raiseDispute" | "claimRefund"
> = {
  SHIPPED: "markShipped",
  DELIVERED: "confirmDelivery",
  DISPUTED: "raiseDispute",
  REFUNDED: "claimRefund",
};

export async function executeEscrowActionOnChain(params: {
  action: EscrowAction;
  orderIdOrKey: string;
  isConnected: boolean;
  chainId: number;
  switchChainAsync: (args: { chainId: number }) => Promise<unknown>;
  writeContractAsync: (args: any) => Promise<`0x${string}`>;
  publicClient?: PublicClient;
}): Promise<string | undefined> {
  const escrowAddress = getEscrowAddress();
  if (!escrowAddress) return undefined;
  if (!params.isConnected) {
    throw new Error("Connect your MetaMask wallet to execute this on-chain escrow action.");
  }
  if (params.chainId !== AMOY_CHAIN_ID) {
    await params.switchChainAsync({ chainId: AMOY_CHAIN_ID });
  }
  const txHash = await params.writeContractAsync({
    address: escrowAddress,
    abi: ESCROW_ABI,
    functionName: ESCROW_FN_BY_ACTION[params.action],
    args: [toBytes32Key(params.orderIdOrKey)],
  });
  if (params.publicClient) {
    const receipt = await params.publicClient.waitForTransactionReceipt({ hash: txHash });
    if (receipt.status !== "success") {
      throw new Error(`On-chain ${ESCROW_FN_BY_ACTION[params.action]} reverted`);
    }
  }
  return txHash;
}

export async function anchorCredentialOnChain(params: {
  credentialId: string;
  holderDid: string;
  expiresAt: string;
  address?: `0x${string}`;
  isConnected: boolean;
  chainId: number;
  switchChainAsync: (args: { chainId: number }) => Promise<unknown>;
  writeContractAsync: (args: any) => Promise<`0x${string}`>;
  publicClient?: PublicClient;
}): Promise<{ txHash: string | null; reason?: "not_configured" | "not_issuer" }> {
  const registryAddress = getRegistryAddress();
  if (!registryAddress || !params.isConnected || !params.address || !params.publicClient) {
    return { txHash: null, reason: "not_configured" };
  }
  const issuerInfo = await params.publicClient.readContract({
    address: registryAddress,
    abi: REGISTRY_ABI,
    functionName: "issuers",
    args: [params.address],
  });
  if (!issuerInfo[0]) {
    return { txHash: null, reason: "not_issuer" };
  }
  if (params.chainId !== AMOY_CHAIN_ID) {
    await params.switchChainAsync({ chainId: AMOY_CHAIN_ID });
  }
  const txHash = await params.writeContractAsync({
    address: registryAddress,
    abi: REGISTRY_ABI,
    functionName: "recordCredential",
    args: [
      toBytes32Key(params.credentialId),
      toBytes32Key(params.holderDid),
      BigInt(Math.floor(new Date(params.expiresAt).getTime() / 1000)),
    ],
  });
  const receipt = await params.publicClient.waitForTransactionReceipt({ hash: txHash });
  if (receipt.status !== "success") {
    throw new Error("On-chain recordCredential reverted");
  }
  await fetch("/api/credentials", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ credentialId: params.credentialId, onChainTxHash: txHash }),
  });
  return { txHash };
}

export async function revokeCredentialOnChainIfRecorded(params: {
  credentialId: string;
  reason: string;
  address?: `0x${string}`;
  isConnected: boolean;
  chainId: number;
  switchChainAsync: (args: { chainId: number }) => Promise<unknown>;
  writeContractAsync: (args: any) => Promise<`0x${string}`>;
  publicClient?: PublicClient;
}): Promise<string | undefined> {
  const registryAddress = getRegistryAddress();
  if (!registryAddress || !params.isConnected || !params.address || !params.publicClient) {
    return undefined;
  }
  const credHash = toBytes32Key(params.credentialId);
  const [rec, ownerAddr] = await Promise.all([
    params.publicClient.readContract({
      address: registryAddress,
      abi: REGISTRY_ABI,
      functionName: "credentials",
      args: [credHash],
    }),
    params.publicClient.readContract({
      address: registryAddress,
      abi: REGISTRY_ABI,
      functionName: "owner",
    }),
  ]);
  const isRecordedOnChain = Number(rec[2]) > 0 && !rec[4];
  const canRevokeOnChain =
    rec[0].toLowerCase() === params.address.toLowerCase() ||
    ownerAddr.toLowerCase() === params.address.toLowerCase();

  if (!isRecordedOnChain || !canRevokeOnChain) {
    return undefined;
  }
  if (params.chainId !== AMOY_CHAIN_ID) {
    await params.switchChainAsync({ chainId: AMOY_CHAIN_ID });
  }
  const txHash = await params.writeContractAsync({
    address: registryAddress,
    abi: REGISTRY_ABI,
    functionName: "revokeCredential",
    args: [credHash, params.reason],
  });
  const receipt = await params.publicClient.waitForTransactionReceipt({ hash: txHash });
  if (receipt.status !== "success") {
    throw new Error("On-chain revokeCredential reverted");
  }
  return txHash;
}
