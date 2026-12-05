---
name: hosting23-business-email
description: Sets up and manages hosting23 business email (email at the customer's own domain, like info@mybrand.com). Use when the user says things like "I want email at my domain", "set up info@", "add a mailbox for my staff", "forward my email", "my email isn't arriving", "catch-all", "spam", or "how do I add my email to my phone".
---

# Business email

Read **hosting23-assistant** first if it isn't loaded.

## 1. What they have

`hosting23_email_overview` shows the plan, usage, email domains, mailboxes, and domains that could still be added. With no email plan, go to section 2; otherwise section 3.

## 2. Buy an email plan

1. `hosting23_list_products` for the business email line. Recommend one plan by how many people need a mailbox.
2. `hosting23_add_to_cart` with `itemType: "product"`, the `productId`, `billingCycle`, and `domain` set to their domain.
3. Ask what the first mailbox should be called (the part before @, such as `info` or their name). `hosting23_checkout` needs it in `mailboxes`, matched to that cart line's `itemId`.
4. Pay as in **hosting23-pay-renew**.

## 3. Add a domain to email

`hosting23_email_add_domain`:
- `source: "owned"` for a domain on this hosting23 account: mail DNS is set up for them (box first).
- `source: "external"` for one registered elsewhere: it returns the records. Give them as short steps for their other provider.

Then `hosting23_email_domain` shows whether the mail DNS is ready. Missing records on a hosting23 domain: `hosting23_add_mail_dns_records` adds only hosting23's own.

## 4. Mailboxes

- **Create**: `hosting23_create_mailbox`. It gets a long random password nobody sees. Tell the customer to set their own password for it on the hosting23 website before using it. Never ask for or invent a mailbox password in chat.
- **Size or daily send limit**: `hosting23_update_mailbox`.
- **Delete**: `hosting23_delete_mailbox` deletes all its mail. Say so plainly; box first.
- **Phone or mail app**: `hosting23_email_domain` returns the IMAP and SMTP settings. Give them in the order the app asks.

## 5. Forwarding, catch-all, spam

- **Forwarder** (mail to `sales@` goes to someone's Gmail): `hosting23_add_forwarder`. The box lists every destination. `hosting23_delete_forwarder` removes one.
- **Catch-all** (mail to addresses that don't exist): `hosting23_set_catch_all`. Recommend `reject`; delivering it all to one mailbox mostly collects spam.
- **Spam filter**: `hosting23_email_spam`. Block a sender with the `blacklist`; allow one with the `whitelist` (asks first, since allowed mail skips the filter).
- **Pause delivery** without deleting anything: `hosting23_set_mail_delivery`.
- **Another domain into the same mailboxes**: `hosting23_email_pointer`.

## 6. "My email isn't arriving"

1. `hosting23_email_domain`: are mail DNS records ready? Is delivery paused?
2. `hosting23_email_logs`: was the message received, rejected or marked spam? Say what happened in one sentence.
3. Check the domain's nameservers weren't moved elsewhere (`hosting23_get_domain`).
4. Fix what you found, or open a ticket with the specific finding (sender, time, what the log shows).

Own mail names (mail.mybrand.com) need certificates: `hosting23_email_certificate` checks them, and with `request: true` asks Let's Encrypt for them.
