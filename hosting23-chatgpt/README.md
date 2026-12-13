# Hosting23 for ChatGPT desktop

The plugin uses the same Hosting23 MCP server as the Claude plugin. It connects to your Hosting23 account for domains, hosting, email, invoices and support, and opens Epic Control Panel (ECP) on the hosting service you approve.

## Build and install locally

Use Node.js 20 or newer, pnpm 9 and `zip` to build. Install the dependencies in the Hosting23 checkout before building. From this repository, run:

```sh
node hosting23-chatgpt/build.mjs /path/to/hosting23.com
```

You can omit the checkout path in the Epic Labs workspace. The build prints a plugin folder, a local marketplace directory and a ZIP under `dist/`. The package includes the Hosting23 server and ECP library. It starts with Node.js and requires no npm install on the customer's computer.

Register the printed marketplace directory and restart ChatGPT desktop. Install **Hosting23** from that marketplace, then use it in a local conversation. Node.js must be available on the desktop app's PATH.

```sh
codex plugin marketplace add /absolute/path/to/the/printed/marketplace
```

Start with “Show my active Hosting23 services.” Approve sign-in in the Client Area. Then ask “Open Epic Control Panel for my site and check which domain it serves.” Approve the panel prompt and check that the result identifies the hosting service you chose. If your account uses two-factor sign-in, open ECP from the Client Area link the tool returns. If the host cannot show approval forms, the server also directs you to the website for gated actions.

## Distribution

The ZIP is for the desktop-only submission path. Public distribution of a local MCP plugin requires OpenAI to approve local MCP submissions for the publishing organization. ChatGPT web would require a separate hosted HTTPS MCP connection with OAuth. [OpenAI desktop-only submission guide](https://developers.openai.com/plugins/deploy/desktop-only) · [OpenAI remote MCP requirements](https://developers.openai.com/plugins/build/mcp-server)
