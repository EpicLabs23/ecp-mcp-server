# Privacy policy: ECP plugin for Claude and ecp-mcp-server

Effective 30 November 2026.

This policy covers the **ECP plugin for Claude** and the **ecp-mcp-server** program it runs, both made by Epic Labs 23. Together they let Claude manage your ECP (Epic Control Panel) hosting account for you: websites, domains, databases, files and similar.

## The short version

- The plugin runs on **your own computer** and talks only to **your own ECP hosting account**.
- **Epic Labs 23 receives nothing** through the plugin. There is no tracking, no analytics and no server of ours in between.
- The only thing it saves is a **log of what Claude did**, kept on your computer, with passwords and other secrets removed.

## What the plugin handles

| What | Where it goes | How long it's kept |
|---|---|---|
| Your ECP panel address (optional, from the plugin's settings) | Kept by Claude in the plugin's settings. | Until you change or remove the plugin's settings. |
| Each connected account: its panel address, username, and the tokens ECP gives when you approve the app in your panel | A file per account in `~/.config/ecp-mcp-server` (`%APPDATA%\ecp-mcp-server` on Windows), readable only by your user. Sent only to that account's ECP address. Your ECP password is never given to the plugin. | Until you disconnect the account (from chat, or with Remove in the panel's System › Connected Apps), change its password, or don't use it for 90 days. The tokens change on every use. |
| What you ask Claude to do, and what your hosting account sends back (lists of sites, file contents, database rows and so on) | Between your ECP account and Claude, through the program on your computer. | Not kept by the plugin. Your hosting account keeps whatever Claude saves there (files, databases, settings) until you delete it. |
| Files you ask Claude to upload | Read from your computer and sent to your ECP account. Files outside the folders you've allowed need your OK first. | Kept on your hosting account until you delete them. |
| A log of each action (which tool, what it was given, success or error) | A file called `audit.log` on your computer, next to the program, or wherever `ECP_MCP_AUDIT_LOG_PATH` points. Passwords, keys and file or SQL contents are replaced with `[redacted]`. Other details, such as an email address you gave Claude or database values it changed, can appear in it. | Until you delete it. It's there so you can check what was done to your account. |

The plugin sends nothing anywhere else. The program itself is downloaded from npm when it starts (`npx ecp-mcp-server`), like any npm package.

## Other parties involved

- **Anthropic (Claude).** Your conversation with Claude, including what the plugin reads from your account, is handled by Anthropic under its own privacy policy: https://www.anthropic.com/legal/privacy
- **Your hosting provider.** Your ECP account and everything on it (your sites, databases and files) are run by whoever hosts it. Their privacy policy covers that data. If Epic Hosting is your provider, that's Epic Hosting's policy.

## Children and young people

Anyone can use the plugin, including people under 18. We don't collect personal data from anyone through it, at any age. Younger users should know that what they ask Claude goes to Anthropic, and is covered by Anthropic's own policy and age rules. A parent or guardian who has a question can contact us at the address below.

## Your choices

- Uninstall the plugin or clear its settings at any time; nothing stays with us, because we never had it.
- Delete `audit.log` whenever you like.
- Change your ECP password in ECP; the plugin then stops working until you enter the new one.

## Changes

If the plugin starts handling data differently, we'll update this policy and its date, and note the change in the [changelog](CHANGELOG.md).

## Contact

Epic Labs 23: agilecraftsdev@gmail.com. Or open an issue at https://github.com/EpicLabs23/ecp-mcp-server/issues.
