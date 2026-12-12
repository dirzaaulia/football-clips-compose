# AI Agent Harness & $0 MCP Setup Guide

Zero-cost Model Context Protocol (MCP) and deterministic quality stack recommended for FootballClips (`Android/CMP` + `Next.js 16` + `Go 1.23`):

## 1. Essential `$0` MCP Servers (`.mcp.json` or IDE MCP Config)
```json
{
  "mcpServers": {
    "context7": {
      "command": "npx",
      "args": ["-y", "@upstash/context7-mcp"]
    },
    "github": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-github"]
    },
    "next-devtools": {
      "command": "npx",
      "args": ["-y", "next-devtools-mcp"]
    }
  }
}
```
- **`context7`**: Fetches exact, up-to-date docs for Compose Multiplatform 1.12, Ktor 3.6, Next.js 16, Tailwind v4, and Style Dictionary v4.
- **`github`**: Lets agents read CI failure logs, PR diffs, and workflow status directly.
- **`next-devtools`**: Exposes live Next.js 16 route diagnostics and runtime hydration errors at `/_next/mcp`.

## 2. Built-In Visual Verification (`$0`)
- **Pre-Code**: Interactive 1:1 HTML prototypes via `generative_ui` (zero Stitch needed).
- **Android Post-Code**: `./gradlew :composeApp:recordRoborazziAndroidHostTest` / `verifyRoborazziAndroidHostTest` (headless Robolectric + Roborazzi PNG diffing, no emulator required).
- **Web Post-Code**: `npx playwright test --project=chromium-desktop --project=chromium-mobile` + `@axe-core/playwright`.
- **Token Sync Gate**: `cd design-tokens && npm run build` enforced by `.github/workflows/ci.yml`.
