"use client";

import { createConfig, http, injected } from "wagmi";
import { polygonAmoy } from "wagmi/chains";
import {
  AMOY_CHAIN_ID,
  ESCROW_ABI,
  MAX_ORDER_POL,
  REGISTRY_ABI,
  getAmoyRpcUrl,
} from "./contracts";

export { AMOY_CHAIN_ID, ESCROW_ABI, MAX_ORDER_POL, REGISTRY_ABI };

export const wagmiConfig = createConfig({
  chains: [polygonAmoy],
  connectors: [injected()],
  transports: {
    [polygonAmoy.id]: http(getAmoyRpcUrl()),
  },
  ssr: true,
});
