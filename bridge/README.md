# RoForge Bridge

A small local companion that lets **RoForge AI** inspect and edit your open
Roblox Studio place.

A hosted website cannot start a process on your computer, so the bridge runs
locally, talks to Studio's official **MCP server**, and keeps one authenticated
outbound WebSocket to RoForge. It never opens a listening port and never sends
your Roblox credentials anywhere.

## Requirements

- Node.js 22 or newer
- Roblox Studio with **Assistant → ⋯ → Manage MCP Servers → Enable Studio as MCP server**

## Setup

1. In RoForge open **Roblox Studio** in the sidebar.
2. Step 3 generates a one-time pairing code.
3. Run the bridge with your RoForge URL and the code:

```bash
node roforge-bridge.mjs --server https://your-roforge-url --code ABCD-1234
```

The code is exchanged for a bridge token stored in `~/.roforge/bridge.json`
(mode 600). You only pair once.

4. Tell the bridge how to reach Studio's MCP server:

```bash
# stdio transport (command printed by Studio)
node roforge-bridge.mjs --server https://your-roforge-url \
  --mcp-command "roblox-studio-mcp"

# HTTP transport (endpoint printed by Studio)
node roforge-bridge.mjs --server https://your-roforge-url \
  --mcp-url http://127.0.0.1:44755/mcp
```

5. Back in RoForge, open step 4 and press **Test connection**. RoForge only
   shows *Connected* after the bridge authenticates **and** Studio answers a
   real `tools/list` / probe round trip.

## What the bridge does

- `initialize` + `tools/list` against Studio's MCP server on startup, so RoForge
  knows exactly which tools exist.
- Relays `tools/call` requests from RoForge AI and returns the raw result.
- Reconnects automatically if RoForge restarts.
- Stops Studio operations immediately when RoForge disconnects.

## Safety

- The bridge authenticates with a per-account token; the WebSocket is rejected
  without it.
- Destructive tool calls (names containing delete/destroy/remove/reset) require
  your approval in the RoForge chat before they are sent.
- Disconnecting in RoForge revokes the pairing record; run the bridge again with
  a new code to reconnect.

## Troubleshooting

- `Could not reach Studio's MCP server` — Studio is closed, the MCP server is
  disabled, or the command/URL changed. Re-open the Manage MCP Servers dialog
  and copy the value again.
- `That pairing code is unknown, already used or expired` — generate a new code
  in step 3 (codes expire after 15 minutes and can be claimed once).
- Nothing happens on Windows — quote the command:
  `--mcp-command "C:\Path\To\studio-mcp.exe"`.
