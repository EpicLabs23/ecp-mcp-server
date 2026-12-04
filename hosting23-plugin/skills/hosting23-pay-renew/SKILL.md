---
name: hosting23-pay-renew
description: Pays hosting23 invoices and handles renewals, the wallet and plan changes. Use when the user says things like "pay my invoice", "what do I owe", "renew my hosting", "my service is about to expire", "pay with bKash", "use my wallet balance", "upgrade my plan", "cancel my service" or "pause my hosting".
---

# Pay, renew, change or cancel

Read **hosting23-assistant** first if it isn't loaded. Show money in normal units, never minor units.

## 1. What is owed

`hosting23_list_invoices` (unpaid first), `hosting23_get_invoice` for the lines. Renewals arrive as invoices, so "renew my hosting" usually means "pay its renewal invoice". `hosting23_dashboard` also lists unpaid invoices and services close to their due date.

## 2. Pay an invoice

Check the wallet first with `hosting23_wallet`.

- **Wallet covers it:** offer to pay from the wallet. `hosting23_pay_with_wallet` shows the customer a box with the invoice, amount and balance. Tell them it's coming. Only they can accept it.
- **Online payment (bKash, card and so on), or the wallet doesn't cover it:** `hosting23_pay_link` gives the invoice page. They pay there, on the website. Never ask for card numbers, PINs or one-time codes in chat.
- Then `hosting23_wait_for_payment`. If it's still waiting, ask whether they finished paying, and call it again. When paid, it says which services are being set up.

## 3. Auto-renew for domains

Domains renew from an invoice too. `hosting23_set_auto_renew` turns automatic renewal on or off per domain. Recommend on for any domain they care about.

## 4. Change, pause or cancel a service

1. `hosting23_service_options` shows the plans a service can move to (priced on its current term), any request already open, and for storage plans the sizes it can change to.
2. `hosting23_service_request` asks hosting23 staff to make the change: `plan_change` (with `targetProductId`, or `targetDiskGb` for a storage plan), `suspend` (pause) or `cancel`. The box shows what is being asked.
3. Explain that staff handle it, so it isn't instant, and that a plan change may bring an invoice for the difference.
4. Changed their mind before staff acted? `hosting23_withdraw_service_request`.

Before a cancel, say what they lose: the website, files, databases and email on that service. Suggest they back up first (**hosting23-deploy-my-app** has the panel tools) and check no domain or email still depends on it.

## 5. Wallet history

`hosting23_wallet` lists top-ups, payments and refunds. Topping up the wallet is done on the website.
