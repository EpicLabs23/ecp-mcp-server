# Privacy policy: hosting23 plugin for Claude and hosting23-mcp

Effective 4 December 2026.

This policy covers the **hosting23 plugin for Claude** and the **hosting23-mcp** program it runs. Together they let Claude look after your hosting23.com account for you: buying and paying for domains, hosting and business email, managing them, and putting a website or app on the hosting you bought.

## The short version

- The program runs on **your own computer**. It talks to **hosting23.com** and, when you ask it to work on a website, to **the control panel of your own hosting**.
- You sign in on the hosting23 website and press **Approve**. Your password never goes into the chat or the program.
- The program keeps two things on your computer: its sign-in for hosting23, and a log of what Claude did on your hosting's control panel.
- There is no tracking and no analytics in the program.

## What the program handles

| What | Where it goes | How long it's kept |
|---|---|---|
| Your hosting23 sign-in for this app (an access key that lasts 1 hour and a renewal key that lasts 30 days and changes every time it's used) | A file only your computer user can read, in `~/.config/hosting23-mcp` (or the folder `HOSTING23_MCP_STATE_DIR` names). Sent only to hosting23.com. | Until you sign out, remove the app on hosting23 under **Security**, **Connected apps**, change your hosting23 password, or 30 days pass without use. Deleting the folder signs this computer out. |
| Your control panel session, when Claude works on a hosting service | The program's memory only, never saved to disk. The one-time code that opens it goes straight from hosting23 to your control panel inside the program; it is never shown in the chat. | Until Claude closes it, you switch to another service, or the program stops. |
| What you ask Claude to do, and what hosting23 and your control panel send back (orders, invoices, DNS records, tickets, file contents, database rows and so on) | Between hosting23 or your control panel and Claude, through the program on your computer. | Not kept by the program. hosting23 and your hosting keep what Claude changes there, as they would if you made the change yourself. |
| Files you ask Claude to upload to your hosting | Read from your computer and sent to your hosting's control panel. Files outside the folders you allowed need your OK first. | On your hosting until you delete them. |
| A log of each control panel action (which tool, what it was given, success or error) | `ecp-audit.log`, in the same folder as the sign-in. Passwords, keys and file or SQL contents are replaced with `[redacted]`. Other details you gave Claude, such as an email address or a database value, can appear in it. | Until you delete it. It's there so you can check what was done. |

The program sends nothing anywhere else. It is downloaded from npm when it starts (`npx hosting23-mcp`), like any npm package.

## What hosting23 records about the connection

When you approve the app, hosting23 stores, with your account:

- the app's name as it introduced itself (for example "Claude (hosting23 plugin)"),
- when it was approved, from which internet address and browser, and when it was last used,
- for every change it makes (an order, a payment, a DNS change and so on), a record of which request it was and that it came through this app.

You see your connected apps on hosting23 under **Security**, **Connected apps** and can remove any of them at once. hosting23 handles this like the rest of your account data.

## Payments

Card, bKash and other online payments always happen on the hosting23 website, never in the chat. Paying from your hosting23 wallet can happen in the chat, but only after you accept a confirmation box showing the invoice and amount. Claude cannot accept it for you.

## Other parties involved

- **Anthropic (Claude).** Your conversation with Claude, including what the program reads from your account, is handled by Anthropic under its own privacy policy: https://www.anthropic.com/legal/privacy
- **hosting23.com.** Your account, orders, invoices, domains, email and support tickets are hosting23's records, covered by hosting23.com's own privacy terms.

## Children and young people

The plugin works only for someone who already has a hosting23 account, and collects nothing beyond what is described above, at any age. What you ask Claude goes to Anthropic and is covered by Anthropic's own policy and age rules.

## Your choices

- Remove the app on hosting23 under **Security**, **Connected apps**, or sign out from the chat. Either one ends the connection on hosting23's side straight away.
- Uninstall the plugin and delete the `~/.config/hosting23-mcp` folder.
- Delete `ecp-audit.log` whenever you like.

## Changes

If the plugin starts handling data differently, we'll update this policy and its date.

## Contact

hosting23 support: support@hosting23.com, or open a support ticket from your hosting23 account.
