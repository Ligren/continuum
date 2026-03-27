# Continuum MCP Server

A [Model Context Protocol](https://modelcontextprotocol.io) server that exposes the Continuum reverse logistics platform to AI assistants. This lets Claude (or any MCP-compatible AI) query live return data, warranty claims, and vendor credits using natural language.

## What This Does

Instead of clicking through dashboards, a CSR can ask Claude:

> "What are all the open returns for Rocky Mountain HVAC?"

Claude calls the `search_rmas` tool, gets live data from the database, and responds with a natural-language summary. The same data that powers the web UI is now accessible to AI assistants.

## Tools

| Tool | Description | Example Query |
|---|---|---|
| `search_rmas` | Search RMAs by status, customer, or RMA number | "Show me all submitted returns for Rocky Mountain" |
| `get_rma_details` | Full RMA with items, dispositions, warranty claims, timeline | "What's the status of RMA-2025-0003?" |
| `get_warranty_claims` | List warranty claims, filter by manufacturer/status | "Which Rheem warranty claims are still pending?" |
| `get_vendor_credit_summary` | Financial summary of credits by status and manufacturer | "How much does Carrier owe us in vendor credits?" |
| `get_return_analytics` | Return trends, top reasons, resolution time, by category | "What are the most common return reasons in the last 30 days?" |
| `lookup_product_warranty` | Product details with warranty policy and duration | "Is the Rheem 50-gal water heater still under warranty?" |

## Resources

| URI | Description |
|---|---|
| `continuum://schema/rma-states` | RMA lifecycle state machine with valid transitions |
| `continuum://schema/return-reasons` | All return reason codes with labels |
| `continuum://schema/disposition-types` | Disposition types with descriptions |
| `continuum://tenants` | Available tenant slugs for tool calls |

## Setup

```bash
# From the monorepo root
pnpm install

# Build the MCP server
pnpm --filter @continuum/mcp-server build
```

Requires `DATABASE_URL` in the root `.env` file (or set as an environment variable).

## Register with Claude Desktop

Add to your Claude Desktop config (`~/Library/Application Support/Claude/claude_desktop_config.json`):

```json
{
  "mcpServers": {
    "continuum-logistics": {
      "command": "node",
      "args": ["/absolute/path/to/packages/mcp-server/dist/index.js"],
      "env": {
        "DATABASE_URL": "your-neon-connection-string"
      }
    }
  }
}
```

## Register with Claude Code

Add to your project's `.claude/mcp.json`:

```json
{
  "mcpServers": {
    "continuum-logistics": {
      "command": "node",
      "args": ["./packages/mcp-server/dist/index.js"],
      "env": {
        "DATABASE_URL": "your-neon-connection-string"
      }
    }
  }
}
```

## Test with MCP Inspector

```bash
# Interactive debugging tool
npx @modelcontextprotocol/inspector node packages/mcp-server/dist/index.js
```

This opens a web UI where you can browse tools, call them with parameters, and inspect the JSON responses.

## Development

```bash
# Run directly with tsx (no build step)
pnpm --filter @continuum/mcp-server dev

# Type-check
pnpm --filter @continuum/mcp-server lint
```

## Demo Script

After showing the web UI (customer portal + admin dashboard), demonstrate AI-native access:

1. **Open Claude** with the MCP server connected
2. Ask: *"What are all the open RMAs for Rocky Mountain HVAC Supply?"*
   - Claude calls `search_rmas` → returns live data from the same database
3. Ask: *"What's the status of RMA-2025-0003 and are there any pending warranty claims?"*
   - Claude calls `get_rma_details` + `get_warranty_claims` → full detail view
4. Ask: *"How much money are we waiting on from vendor credits?"*
   - Claude calls `get_vendor_credit_summary` → financial summary
5. Ask: *"What products have the highest return rates? Should we flag any quality issues?"*
   - Claude calls `get_return_analytics` → strategic analysis

**The punchline:** The same data that powers the web UI is now accessible to AI assistants. A CSR can ask Claude natural-language questions about returns instead of clicking through dashboards. This is what AI-native engineering looks like — the platform is built to be consumed by both humans AND AI.
