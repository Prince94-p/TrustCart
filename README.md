# TrustCart

A light-mode, responsive Next.js 14 demo marketplace for Code Relay 5.0 Track 04.

## Run locally
1. Install Node.js 18.17+.
2. Extract this ZIP and open the `trustcart-web` folder.
3. Run `pnpm install`
4. Run `pnpm dev`
5. Open http://localhost:3000

You can also use `npm install && npm run dev`.

## Demo behavior
- All marketplace, credential, AI analysis, seller and order data is synthetic.
- Wallet connect is a clearly labelled local demo wallet; no transaction is sent.
- SIWE, signatures, credential verification and escrow are mocked.
- Polygon Amoy is shown as the intended test network; this frontend does not interact with a deployed contract.
- Do not use real funds or treat demo credentials as real proof.

## Pages
`/` marketplace · `/product/honey-001` details · `/checkout` checkout · `/order/order-1001` order · `/seller` seller dashboard · `/seller/create` listing form · `/issuer` credential issuer.
