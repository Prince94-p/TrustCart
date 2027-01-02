import { createPublicClient, decodeEventLog, http } from "viem";
import { polygonAmoy } from "viem/chains";
import { ESCROW_ABI } from "./wagmi";
import { getAmoyRpcUrl, getEscrowAddress } from "./contracts";

export interface OnChainTxVerificationResult {
  verified: boolean;
  reason?: string;
}

/**
 * Verifies an on-chain Polygon Amoy escrow transaction receipt and matching
 * TrustCartEscrow event log server-side so frontend-supplied txHashes are never trusted blindly.
 */
export async function verifyOnChainEscrowTx(params: {
  txHash: string;
  expectedEvent: "EscrowCreated" | "OrderShipped" | "DeliveryConfirmed" | "DisputeRaised" | "Refunded";
}): Promise<OnChainTxVerificationResult> {
  const hash = params.txHash.trim();
  if (!/^0x[a-fA-F0-9]{64}$/.test(hash)) {
    return { verified: false, reason: "Invalid transaction hash format" };
  }

  const escrowAddress = getEscrowAddress();
  if (!escrowAddress) {
    return {
      verified: false,
      reason: "NEXT_PUBLIC_ESCROW_ADDRESS is not configured for on-chain verification",
    };
  }

  try {
    const client = createPublicClient({
      chain: polygonAmoy,
      transport: http(getAmoyRpcUrl()),
    });

    const receipt = await client.getTransactionReceipt({
      hash: hash as `0x${string}`,
    });

    if (!receipt || receipt.status !== "success") {
      return { verified: false, reason: "On-chain transaction did not succeed" };
    }

    const expectedAddrLower = escrowAddress.toLowerCase();
    const matchingLogs = receipt.logs.filter(
      (log) => log.address.toLowerCase() === expectedAddrLower
    );

    if (matchingLogs.length === 0) {
      return {
        verified: false,
        reason: "Transaction did not interact with the configured TrustCartEscrow contract",
      };
    }

    const hasExpectedEvent = matchingLogs.some((log) => {
      try {
        const decoded = decodeEventLog({
          abi: ESCROW_ABI,
          data: log.data,
          topics: log.topics,
        });
        return decoded.eventName === params.expectedEvent;
      } catch {
        return false;
      }
    });

    if (!hasExpectedEvent) {
      return {
        verified: false,
        reason: `Expected ${params.expectedEvent} event not found in transaction receipt`,
      };
    }

    return { verified: true };
  } catch (err) {
    return {
      verified: false,
      reason:
        err instanceof Error
          ? `Polygon Amoy RPC verification failed: ${err.message}`
          : "Polygon Amoy RPC verification failed",
    };
  }
}
