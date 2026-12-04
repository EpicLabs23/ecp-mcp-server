---
name: hosting23-get-online
description: Takes a hosting23 customer from nothing to a working website, doing the work with the hosting23 tools: find and buy a domain and hosting, pay, connect the domain, then put the site online. Use this, not general advice, whenever the user wants a website, domain or hosting and has not said they use another company, since installing the hosting23 plugin means they want hosting23 to do it. Triggers include "I want a website", "get my business online", "start a blog or shop", "I need hosting and a domain", or "make me a WordPress site" and they don't have hosting yet.
---

# Get online: domain, hosting, website

Read **hosting23-assistant** first if it isn't loaded: plain language, sign-in, confirmation boxes.

## 1. See what they already have

`hosting23_whoami`, then `hosting23_list_services` and `hosting23_list_domains`. If they already have hosting, skip to **hosting23-deploy-my-app**. If they already own a domain (here or elsewhere), use it and skip buying one.

## 2. Pick a domain

Ask what the business or site is called. Use **hosting23-buy-domain** section 1 to find a free name. Suggest one, with its yearly price and renewal price.

## 3. Pick hosting

- `hosting23_list_service_lines`, then `hosting23_list_products` for the hosting line.
- Recommend **one** plan for what they described. A personal site, blog or small business site fits the smallest plan; a shop or several sites the next one up. Say why in a sentence. Only open `hosting23_get_product` details if they ask or you need the term codes.
- Recommend a yearly term when it's cheaper per month, and say so.

## 4. Cart and order

1. `hosting23_add_to_cart` for the domain (`itemType: "domain_register"`, `domain`, `termYears`) and for the hosting (`itemType: "product"`, `productId`, `billingCycle`).
2. `hosting23_view_cart` and read the lines and total back in normal money.
3. If they have a promo code, `hosting23_preview_coupon` first.
4. `hosting23_checkout`. Tell them a box will ask them to confirm the order. It creates an unpaid invoice; nothing is charged yet.
   - If it returns a website link instead (two-factor sign-in, or no boxes in this chat app), give them the link. Their chat cart is already in it. When they say it's done, carry on at step 5 with `hosting23_list_invoices`.

## 5. Pay

Follow **hosting23-pay-renew** section 2. When `hosting23_wait_for_payment` reports the order paid, it also says which services are being set up.

## 6. Connect the domain to the hosting

1. `hosting23_get_service` on the new hosting until it's ready for a domain (setup can take a few minutes; check again rather than guessing).
2. `hosting23_hosting_set_domain` with `source: "owned"` for a domain on this account (DNS is pointed automatically; the customer confirms in a box). For a domain registered somewhere else, use `source: "external"` and give them the records it returns, in plain steps for their other provider.
3. `hosting23_hosting_check_domain` with `activate: true`. A new domain can take minutes to a few hours to point everywhere. If it isn't ready, say so plainly and check again later; don't keep changing settings.

## 7. Put the site online

Continue with **hosting23-deploy-my-app**. For someone with no code of their own, that's WordPress.

## 8. Finish

Tell them: their web address, what they bought and when it renews, and where to see it all on hosting23. Suggest turning on auto-renew for the domain if it's off (`hosting23_set_auto_renew`).
