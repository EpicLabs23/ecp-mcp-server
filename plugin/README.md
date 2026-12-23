# ECP plugin for Claude

Run your ECP (Epic Control Panel) hosting account by chatting with Claude. You don't need to know anything about servers: say what you want in your own words, and Claude does it in your account, explains what it's doing, and asks before anything risky.

## What you can ask

- **"Make me a WordPress site for my bakery on bakery.com"**: full install, HTTPS, and a one-click login to your new site.
- **"Put my GitHub project online"**, **"Move my site from my old cPanel host"**
- **"Install n8n on flows.example.com"**: n8n workflow automation on your own domain, with your owner login set up before it goes public.
- **"Connect my domain"**, **"Add the DNS record Google gave me"**, **"Send www to my main address"**, **"Get the padlock on my site"**
- **"My site is down"**, **"It shows a 502 error"**, **"I'm locked out of WordPress"**
- **"Create a database for my app"**, **"Back up my database"**, **"Restore yesterday's backup"**
- **"Change the email address in my site's settings file"**, **"My disk is full, what can I delete?"**
- **"How's my hosting doing?"**: a quick checkup of sites, space, traffic, HTTPS and warnings.

## Before you start

You need:

1. An ECP hosting account, and its **panel address** (the address you open to log into ECP, like `https://example.com:2324`, or an access hostname with its port, like `https://cp.example.com:443`).
2. **Node.js** installed on your computer (version 18 or newer, from [nodejs.org](https://nodejs.org), the "LTS" download). The plugin uses it to talk to your account.
3. Claude Code (terminal, desktop app, or VS Code / JetBrains extension).

## Install

In Claude, type:

```
/plugin marketplace add EpicLabs23/ecp-mcp-server
/plugin install ecp@epiclabs23
```

Claude can ask for your panel address. Restart Claude when it's done, then say **"connect my hosting"**: your ECP panel opens in the browser, you log in there if needed and press **Approve**. Your ECP password is never given to Claude or saved on your computer. You can connect more than one account and ask Claude to switch between them.

To remove the connection: ask Claude to disconnect, or in the panel go to **System › Connected Apps** and press Remove.

## How it keeps you safe

- It acts only on accounts you approved in their own panel, one at a time, with the same permissions you have there. Claude can't approve another app for you.
- Before anything that deletes, overwrites or could take a site offline, Claude explains in plain words what will happen and waits for your "yes".
- Running a command on the server always shows you the exact command in an approval prompt first. Saying no runs nothing.
- Every action is written to a local log file on your computer.

Don't turn on any "approve everything automatically" setting for this plugin.

## What still needs the ECP panel

A few things need your web browser: starting or restoring a full file backup, and approving a GitHub/GitLab/Bitbucket connection. Claude tells you exactly where to click when you hit one of these.

## What's inside

- The [ECP MCP server](https://github.com/EpicLabs23/ecp-mcp-server) (about 200 actions across websites, domains, HTTPS, databases, files, backups and settings), run on your computer with `npx`.
- Guides that teach Claude how to do common jobs step by step for non-technical users: launching a website, domains and HTTPS, fixing a broken site, databases, files and backups, and account checkups.

## Help

Problems or ideas: [open an issue](https://github.com/EpicLabs23/ecp-mcp-server/issues).

## License

MIT

## Privacy

The plugin runs on your computer and talks only to your own ECP account; Epic Labs 23 receives nothing through it. Details: [privacy policy](https://github.com/EpicLabs23/ecp-mcp-server/blob/master/PRIVACY.md).
