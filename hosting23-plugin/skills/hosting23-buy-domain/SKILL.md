---
name: hosting23-buy-domain
description: Finds, buys or moves a domain name for a hosting23 customer, and handles a domain's settings afterwards (auto-renew, lock, privacy, nameservers, DNS records). Use when the user says things like "is mybrand.com free", "buy a domain", "register a .com.bd", "move my domain to hosting23", "transfer my domain", "point my domain", "add a DNS record" or "hide my details from WHOIS".
---

# Domains

Read **hosting23-assistant** first if it isn't loaded.

## 1. Find a free name

- `hosting23_search_domains` with a bare name ("mybrand") checks it across extensions; a full name ("mybrand.com") checks just that one.
- Show the few best matches with the yearly price **and the renewal price** (`hosting23_list_tlds` has both). A cheap first year with an expensive renewal is worth pointing out.
- If their first choice is taken, suggest close variants (another extension, a short extra word). Don't suggest names that copy a well-known brand.

## 2. Buy it

`hosting23_add_to_cart` with `itemType: "domain_register"`, `domain`, `termYears` (1 unless they want more). Then order and pay as in **hosting23-pay-renew**. After it's paid, `hosting23_list_domains` shows it; some extensions need the owner to confirm an email from the registry first (see section 5).

## 3. Move a domain in from another company

1. `hosting23_check_domain_transfer` says whether it can move now and, if not, why (recently registered, locked at the other company, and so on). Explain the reason in plain words and what they need to do at the other company.
2. A transfer needs the **transfer code** from their current company. That code must never go through the chat, so the transfer is started on the hosting23 website. Send them there.
3. Afterwards, `hosting23_list_domains` shows the transfer's progress. `hosting23_cancel_domain_transfer` stops one still waiting on them (refunded; box first).

## 4. Settings after purchase

- **Auto-renew**: `hosting23_set_auto_renew`. Recommend it on. Turning it off asks first, because the domain can expire.
- **Transfer lock**: `hosting23_lock_domain` turns it on. Unlocking is website only.
- **Privacy**: `hosting23_set_domain_privacy`. Recommend `level: "high"` and the contact form on. Making details public asks first.
- **Nameservers**: `hosting23_set_nameservers`. Leave them on hosting23 ("basic") unless the customer uses another DNS service on purpose. Warn that with custom nameservers, DNS records set here stop working.
- **DNS records**: `hosting23_get_dns` to read; `hosting23_add_dns_record`, `hosting23_update_dns_record`, `hosting23_delete_dns_record` to change. Every change shows a box. Before deleting or changing a record, say what it does today (for example "this one sends your email to Google"). For hosting and email, prefer the tools that set records for you (`hosting23_hosting_set_domain`, `hosting23_add_mail_dns_records`) over writing records by hand.

## 5. Owner verification

Some domains wait for the owner to click a link in an email from the registry. `hosting23_get_domain` shows this. Ask them to look for it (including spam). If it never came, `hosting23_domain_verification_help` asks staff to send it again.

## 6. Giving a domain to someone else

Website only. Accepting or declining a domain someone is giving to this account works here: `hosting23_domain_handover` (box first).
