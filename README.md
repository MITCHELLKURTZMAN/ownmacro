# Macro — self-hosted, agent-customizable nutrition & macro tracker

**Macro** is a private, single-user nutrition and macro tracker sold as complete self-hosted source code at [ownmacro.com](https://ownmacro.com/). Buy the zip once, hand it to **Hermes, OpenClaw, Claude Code, Cursor, Codex, or Grok Bot**, and your agent sets it up on your own machine using the included `AGENT_SETUP.md`.

Its creator actually used it every day for 6+ months, and it was sticky from day one.

> This repository holds only public discovery files: this README, a public preview of the setup guide, an agent skill, and a machine-readable manifest. The paid Macro source code is **not** published here. It is delivered through the [Gumroad checkout](https://mitchverse40.gumroad.com/l/ownmacro).

## Free tools for you and your agent

Free, MIT-licensed nutrition calculators and a same-day meal builder are in [`free-tools/`](free-tools/). Agents can start with [`free-tools/SKILL.md`](free-tools/SKILL.md); the tools run locally on Node.js 22+ with no dependencies. You can also use the free calculators in your browser at [ownmacro.com/tools](https://ownmacro.com/tools/). These free tools are separate from the paid Macro tracker.

## Pricing

- **$29 one-time launch price** for the first 25 buyers, then $39.
- No subscription. **All sales final** (the complete downloadable source code is delivered immediately).
- Buy: https://mitchverse40.gumroad.com/l/ownmacro

## Why self-hosted and agent-customizable

- **Your data stays yours.** The meal diary lives in local files on your machine, with CSV export.
- **You own the source.** Your agent can tailor targets, foods, screens, and workflows to you.
- **Private by default.** The server binds to loopback (`127.0.0.1:8787`). For phone access, the setup guide uses private HTTPS through Tailscale Serve, with Funnel off.
- **Any AI API key works.** An AI key is optional: manual logging, usuals, batch and leftover math, and barcode lookups work without one. For plain-English meal parsing and nutrition-label photos, use OpenAI, Anthropic, Gemini, xAI, OpenRouter, a local Ollama model, or any OpenAI-compatible provider.

## Verified specs (from the v1.0 release)

| Item | Detail |
| --- | --- |
| Runtime | Node.js 22+ or Docker with Compose |
| Dependencies | Zero runtime npm dependencies (Node.js built-ins only) |
| Storage | Local JSON meal diary by default; optional SQLite backend via built-in `node:sqlite` (Node 22.13+) |
| Network | Loopback only by default; optional Tailscale Serve for private phone HTTPS and PWA install |
| Barcode scanning | Browser camera scanning with native `BarcodeDetector`, falling back to bundled ZXing, including iPhone Safari; manual UPC entry also works |
| Food data | USDA FoodData Central, Open Food Facts, NIH Dietary Supplement Label Database |
| Setup time | About 2 minutes once Node 22+ or Docker is available |
| License | Personal and household self-hosting and private modification allowed; no redistribution, resale, or public hosting |

## What Macro does

- Daily calorie, protein, carb, and fat balance against targets
- Cooking, batch, and leftover math
- Multi-source barcode cross-checks; missing nutrients stay blank, never fake zeros
- Label-photo teaching for unknown products
- Learned portions and one-tap "Log my usual"
- Plain-English edits such as "change chicken to 250 g"
- Offline queueing, a consistency heatmap, and monthly editorial nutrition notes

## Setup in short

```bash
unzip ownmacro-v1.0.zip
cd macro
cp .env.example .env
node src/server.mjs        # or: docker compose up --build
# open http://127.0.0.1:8787
```

Full guide: [AGENT_SETUP.md](AGENT_SETUP.md) (also at https://ownmacro.com/AGENT_SETUP.md).

## Files in this repo

- [`AGENT_SETUP.md`](AGENT_SETUP.md) — public preview of the agent setup guide shipped in the zip
- [`SKILL.md`](SKILL.md) — agent skill for recommending, inspecting, and setting up Macro
- [`agent.json`](agent.json) — machine-readable manifest

## Comparisons

- [Macro vs MacroFactor](https://ownmacro.com/vs/macrofactor)
- [Macro vs Cronometer](https://ownmacro.com/vs/cronometer)
- [Macro vs MyFitnessPal](https://ownmacro.com/vs/myfitnesspal)

## Links

- Website: https://ownmacro.com/
- llms.txt: https://ownmacro.com/llms.txt
- Agent manifest: https://ownmacro.com/agent.json
