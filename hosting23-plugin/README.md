# hosting23 plugin for Claude

Run your hosting23.com account from a chat with Claude: find and buy a domain, hosting or business email, pay for it, manage your DNS, mailboxes, renewals and support tickets, then put your website or app online on the hosting you bought.

## What you need

- A hosting23.com account.
- Claude Code (terminal, desktop app, or VS Code / JetBrains extension).
- Node.js 20 or newer on your computer (the "LTS" download from nodejs.org).

## Install

In Claude Code:

```
/plugin marketplace add EpicLabs23/ecp-mcp-server
/plugin install hosting23@epiclabs23
```

The first time you ask about your account, Claude opens hosting23 in your browser. Sign in as usual and press **Approve**. That's it: no password or key goes into the chat.

You don't need the separate **ecp** plugin as well: this one already includes its control panel tools for your hosting23 hosting.

Optional setting: **Upload folder**, a folder on your computer Claude may upload website files from without asking each time.

## Things you can ask

- "I want a website for my bakery. Get me a domain and hosting."
- "Is mybrand.com free? How much is it each year?"
- "Set up info@mybrand.com and forward it to my Gmail."
- "What do I owe? Pay it from my wallet."
- "Put my GitHub repo online on my hosting."
- "My site is down, can you check?"

## Safety

- Anything that spends money, cancels or deletes something, or changes where your website or email goes shows you a confirmation box first. Only you can answer it.
- Card and bKash payments, passwords, domain transfer codes and unlocking a domain are done on the hosting23 website, never in the chat.
- If your account uses two-factor sign-in, orders and opening the control panel are finished on the website too.
- See and remove connected apps any time on hosting23 under **Security**, **Connected apps**.

Privacy: see [PRIVACY.md](PRIVACY.md).

Help: support@hosting23.com, or open a ticket from your hosting23 account.
