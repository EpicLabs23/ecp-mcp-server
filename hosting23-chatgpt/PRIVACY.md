# Hosting23 plugin for ChatGPT privacy policy

The plugin runs the Hosting23 MCP server on your computer. It connects to Hosting23 for the shop and your customer account. When you approve access to a hosting service, it connects to that service's Epic Control Panel (ECP).

- Sign in and approve access in your browser. Hosting23 checks that connection when the plugin uses your account. The plugin keeps the connection tokens in its private local data directory.
- ECP sign-in uses a one-time code exchanged directly with your control panel. The server keeps the panel session in memory until it closes, you switch services, or the server stops.
- Your tool requests and the results can appear in ChatGPT. They may include account details, invoices, tickets, DNS records, and web or database data you ask to inspect. OpenAI handles this information under its [privacy policy](https://openai.com/policies/privacy-policy/).
- The plugin reads local files when you ask it to upload them to your hosting. It records ECP actions in a local audit log. The log redacts common credential fields and can contain account details and other tool arguments.
- Hosting23 records account changes made through the connection. Card and bKash payments take place on the Hosting23 website.

You can sign out through the plugin or revoke its access under **Security → Connected apps** in the Hosting23 Client Area. You can also delete the plugin's local data directory to remove its saved sign-in and audit log. Contact Hosting23 through a support ticket in the Client Area or at support@hosting23.com.
