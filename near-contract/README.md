# GeekPay NEAR contract

The smart contract behind GeekPay's invoice payments on NEAR, deployed at [`v0.geekpay.near`](https://nearblocks.io/address/v0.geekpay.near). It has been in use since 2022.

Rust, built with `near-sdk`. The source is in [`src/lib.rs`](src/lib.rs).

## What it does
- **Invoices on-chain:** `create_invoice`, `get_invoice`, `invoice`.
- **Payments in NEAR and whitelisted tokens:** `near_deposit`, plus the token receiver for NEP-141 tokens (`add_token_to_whitelist`, `whitelisted_tokens`).
- **Withdrawals by the recipient once the invoice is approved, with rollback if a transfer fails:** `approve_invoice_to_withdraw`, `withdraw`, `handle_withdraw`, `rollback`.
- **GeekPay's fee kept apart from client funds:** `get_fee_balance`, `withdraw_fees`.
- **Upgrades and migrations:** `upgrade`, `migrate`, `version`.

## Build and test
```bash
./scripts/build.sh
npm install && npm test
```

## Licence
GNU General Public License v2.0, see [LICENSE](LICENSE).

This is a copy of the current code without its git history. GeekPay's main development happens in private repositories.
