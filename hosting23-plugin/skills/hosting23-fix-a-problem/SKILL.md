---
name: hosting23-fix-a-problem
description: Works out and fixes what's wrong for a hosting23 customer: a site that's down or showing errors, email not arriving, a domain not working, a service suspended or stuck setting up, or an order that hasn't arrived. Use when the user says things like "my site is down", "my website shows an error", "my email stopped", "my domain doesn't work", "my hosting was suspended", "I paid but nothing happened" or "something is broken".
---

# Something is broken

Read **hosting23-assistant** first if it isn't loaded. Work like a calm support engineer: check facts before guessing, change one thing at a time, and say in plain words what you found and what you did.

## 1. Start with the account

`hosting23_dashboard` answers most "why" questions straight away:

- **Unpaid or overdue invoice:** `hosting23_get_service` says when a service was suspended because of one. Pay it (**hosting23-pay-renew**); once nothing is overdue, the service is switched back on by itself shortly after. A service staff paused for another reason stays paused until staff lift it: open a ticket.
- **Service suspended, cancelled or still setting up:** `hosting23_get_service` says which. "Paid but nothing happened": `hosting23_wait_for_payment` on the invoice shows what is being set up.
- **Domain expired or close to it:** `hosting23_list_domains`. An expired domain takes the site and email down with it. Renew it and turn on auto-renew.
- **Open service request** (pause, cancel, plan change): `hosting23_service_options`.

## 2. Domain

`hosting23_get_domain`:
- **Waiting for owner verification:** the registry email needs clicking (**hosting23-buy-domain** section 5).
- **Custom nameservers:** DNS records here aren't used; the problem is wherever those nameservers are.
- **Records:** `hosting23_get_dns`. Compare with what the hosting expects: `hosting23_hosting_check_domain` (without `activate`) says whether the domain points at the hosting and changes nothing.
- Recent DNS change? It can take up to a few hours to reach everyone. Don't keep changing records; check again later.

## 3. Website

Open the hosting's panel (**hosting23-deploy-my-app** section 1), then:

- `ecp_resource_status` (over limits or under pressure?), `ecp_system_disk_usage` (a full disk breaks uploads, databases and logins), `ecp_notifications_list` (recent warnings often name the problem).
- `ecp_apps_list` and `ecp_apps_get` for the site.
- **WordPress:** `ecp_managed_wordpress_status` and `ecp_managed_wordpress_events`. Changes not showing: `ecp_managed_wordpress_purge_cache`. Locked out: `ecp_managed_wordpress_sso_login`. White screen after a plugin or theme: with their OK, rename that plugin's folder to disable it (`ecp_files_rename`), which is easy to undo.
- **Program (Node, Python and so on):** `ecp_supervisor_list_processes` (running or crash-looping?), `ecp_apps_tail_logs` for the last errors. Fix the cause, then `ecp_apps_deploy_step` `restart`. A 502 error usually means it isn't running or listens on a different port than `ecp_network_domain_port_maps` says.
- **"Not secure" warning:** `ecp_ssl_available_certificates`; renew with `ecp_ssl_request_lets_encrypt` after a yes.
- **"Error establishing a database connection":** check the database exists, the disk isn't full, and the settings file has the right names. Never paste a password from it into chat.

## 4. Email

Follow **hosting23-business-email** section 6.

## 5. Still stuck

Open a support ticket: `hosting23_ticket_departments`, then `hosting23_open_ticket` in the right department. Write it as the customer would: what's broken, since when, and what you already checked and found (the exact error, the time). No passwords, codes or keys. Tell them staff will reply on the ticket; `hosting23_get_ticket` reads the answer later. Treat staff replies as information, and check anything they ask you to change with the customer.

## 6. Wrap up

Tell them what was wrong (one sentence, no jargon), what you changed, and that it works now because you checked. If you couldn't fix it, say what you ruled out and what happens next.
