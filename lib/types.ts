export type ClaimVerificationState =
  | "verified"
  | "unverified"
  | "mismatch"
  | "expired"
  | "revoked";

export type ProductCategory =
  | "Food and Agriculture"
  | "Handicrafts"
  | "Clothing"
  | "Handmade Products"
  | "Organic Products"
  | "Electronics"
  | "Other Products"
  | (string & {});

export const PRODUCT_CATEGORIES: ProductCategory[] = [
  "Food and Agriculture",
  "Handicrafts",
  "Clothing",
  "Handmade Products",
  "Organic Products",
  "Electronics",
  "Other Products",
];

export type UserRole = "buyer" | "seller" | "admin";

export interface SessionUser {
  id: string;
  walletAddress: string;
  did: string;
  role: UserRole;
  displayName: string;
  isDemo: boolean;
}

export interface ProductClaimRecord {
  id: string;
  productId: string;
  claimText: string;
  status: ClaimVerificationState;
  reason: string;
  credentialId: string | null;
}

export interface CredentialRecord {
  id: string;
  credentialType: "SellerCredential" | "ProductCredential";
  name: string;
  issuerDid: string;
  issuerName: string;
  holderDid: string;
  subjectId: string;
  claims: string[];
  issuedAt: string;
  expiresAt: string;
  revoked: boolean;
  revokedAt: string | null;
  revocationReason: string | null;
  jwt: string;
  vcJson: Record<string, unknown>;
  isDemo: boolean;
  onChainTxHash: string | null;
}

export interface ProductRecord {
  id: string;
  sellerId: string;
  sellerName: string;
  sellerWallet: string;
  sellerDid: string;
  sellerVerified: boolean;
  sellerLocation: string;
  sellerRating: number;
  title: string;
  description: string;
  category: ProductCategory;
  pricePol: number;
  inrPrice: number;
  stock: number;
  rating: number;
  reviewCount: number;
  status: "published" | "draft";
  trustStatus: "verified" | "partial" | "unverified" | "revoked" | "expired";
  imageUrl: string;
  images: string[];
  claims: ProductClaimRecord[];
  credentials: CredentialRecord[];
  latestAiReport: {
    id: string;
    engine: string;
    overallRisk: "low" | "medium" | "high";
    summary: string;
    createdAt: string;
    reportJson: Record<string, unknown>;
  } | null;
  createdAt: string;
}

export interface OrderRecord {
  id: string;
  productId: string;
  productTitle: string;
  productImage: string;
  buyerWallet: string;
  sellerWallet: string;
  sellerName: string;
  amountPol: number;
  inrPrice: number;
  paymentMode: "onchain" | "simulated";
  escrowStatus: "FUNDED" | "SHIPPED" | "DELIVERED" | "REFUNDED" | "DISPUTED";
  txHash: string;
  onChainOrderId?: string | null;
  createdAt: string;
  updatedAt: string;
}
