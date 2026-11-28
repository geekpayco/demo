# GeekPay app: code for reviewers

This is the code that runs [app.geekpay.co](https://app.geekpay.co) today, shared for review. It's a copy of the production branch (`main`, 29 October 2026) without its git history. Secrets, key files and deployment configuration have been removed.

**Not open source.** © 2026 GeekPay, all rights reserved. Shared so reviewers can see what exists today. Please don't reuse or redistribute it.

## What's here
| Folder | What it is |
|---|---|
| [`backend/`](backend) | The API: Node.js, Express, TypeORM, Postgres |
| [`front-end/`](front-end) | The web app: React, Redux |

## Where to look
- **Invoices:**
  - [`backend/src/services/invoices.service.ts`](backend/src/services/invoices.service.ts)
  - [`backend/src/controllers/invoice.controller.ts`](backend/src/controllers/invoice.controller.ts)
- **Payments through NEAR Intents (cross-chain, any token):**
  - [`backend/src/services/near-intents.service.ts`](backend/src/services/near-intents.service.ts)
  - [`backend/src/services/near-intents-indexer.service.ts`](backend/src/services/near-intents-indexer.service.ts)
  - [`backend/src/controllers/near-intent.controller.ts`](backend/src/controllers/near-intent.controller.ts)
- **On-chain payment and payout records:** [`backend/src/services/invoice-transactions.service.ts`](backend/src/services/invoice-transactions.service.ts)
- **Withdrawal authorisation:** [`backend/src/services/withdrawal-auth.service.ts`](backend/src/services/withdrawal-auth.service.ts)
- **Data model:** [`backend/src/entities/`](backend/src/entities)
- **Web app screens:** [`front-end/src/pages/`](front-end/src/pages)

GeekPay's NEAR smart contract is public, under GPL-2.0, in [`near-contract/`](../near-contract).

## What this code doesn't include
- **The relaunch**, now being built for release in mid-January 2027: new sign-in and wallets, payroll in one approval, Checks, reports and the AI financial agent.
- **Any Stellar work.** Everything on Stellar is what the SCF #46 award would fund.
