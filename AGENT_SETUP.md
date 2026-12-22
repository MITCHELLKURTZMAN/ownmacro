# macro 2-minute setup

**macro** is the self-hosted nutrition app. **Own Macro** (`ownmacro.com`) is
the product umbrella and release name. The download is `ownmacro-v1.0.zip`.
Unpacking it creates a `macro/` directory.

Give the ZIP and the prompt below to Hermes, OpenClaw, Claude Code, Cursor,
Codex, or Grok Bot. The agent needs file and terminal access on the machine
where you want to run macro.

> Set up macro from this ZIP as a private single-user app. Unpack it and read
> AGENT_SETUP.md first. Use the local diary and leave AI and Google Health off
> for the first run. Follow the checklist and report each step as pass, fail,
> or blocked, with the local URL and the command to stop the app. Ask me
> before installing prerequisites, connecting accounts, sending data to a
> model, or changing my network. Keep the app off the public internet.

## Unpack

From the directory that contains the zip:

```bash
unzip ownmacro-v1.0.zip
cd macro
```

Confirm these files are present: `AGENT_SETUP.md`, `.env.example`, `LICENSE`,
`Dockerfile`, `docker-compose.yml`, `package.json`, `src/`, and `public/`.

## Prerequisites

- Node.js 22 or newer, **or** Docker with Compose
- Optional: Tailscale, for private phone HTTPS, barcode scanning, and PWA install
- Optional: a Google Cloud OAuth client, only if you want Google Health sync

No database, ArcadeDB, or Google account is required for local use.

## Deploy in about 2 minutes

From the unzipped `macro` directory:

```bash
cp .env.example .env
```

**Node.js**

```bash
node src/server.mjs
```

**Docker**

```bash
docker compose up --build
```

Open [http://127.0.0.1:8787](http://127.0.0.1:8787).

The server binds only to loopback. Docker Compose publishes that port on
`127.0.0.1` only. Runtime files are written under `.data/`. The local JSON
meal diary is the default. Google Health stays disconnected until you add
OAuth credentials. Docker keeps its data in the Compose `macro-data` volume.

Stop with Ctrl+C, or `docker compose down` to preserve the Docker volume.

## Agent checklist

1. Unpack `ownmacro-v1.0.zip` and `cd macro`. Do not rebuild macro from scratch.
2. Confirm Node 22+ (`node -v`) or Docker (`docker compose version`).
3. Copy `.env.example` to `.env` if `.env` is missing. Do not invent secrets.
4. Leave `HOST=127.0.0.1`. Do not set `HOST=0.0.0.0`.
5. Start with `node src/server.mjs` or `docker compose up --build`.
6. Confirm `GET /healthz` on `http://127.0.0.1:8787/healthz` returns `{"ok":true}`.
7. Do not enable Tailscale Funnel, public port forwards, or `0.0.0.0` publishes.
8. Run `npm run doctor` for a Node install and report each check as pass or fail.
9. Open the app, choose **Log manually**, enter a test meal and known nutrition
   totals, and explicitly save it. Refresh and verify it appears under **Today**.
   Ask before writing to a connected Google account. Report any check skipped.

## Tailscale Serve: phone barcode scanning and PWA install

Phone cameras and PWA install need HTTPS. Tailscale Serve gives a private
HTTPS URL on your tailnet. Funnel must stay off.

1. Install Tailscale on the computer that runs macro and on the phone.
   Sign both into the same tailnet.
2. Keep macro running on loopback port 8787.
3. On the host:

```bash
tailscale serve --bg 8787
tailscale serve status
```

4. Edit `.env`:

```bash
PUBLIC_URL=https://YOUR-DEVICE.YOUR-TAILNET.ts.net
TAILSCALE_AUTH_REQUIRED=true
TAILSCALE_ALLOWED_LOGINS=you@example.com
GOOGLE_REDIRECT_URI=https://YOUR-DEVICE.YOUR-TAILNET.ts.net/auth/google/callback
```

Use the exact MagicDNS name from `tailscale serve status`. Restart macro.
5. On the phone, open that HTTPS URL, then use the browser's install / Add
   to Home Screen action.

Docker alternative: put a Tailscale auth key in `TS_AUTHKEY` and run
`docker compose --profile tailscale up --build`. The sidecar uses
`tailscale/serve.json`, proxies to `127.0.0.1:8787`, and keeps Funnel off.

## Optional SQLite diary

Stop macro and back up `.data/`. Set `MEAL_DIARY_BACKEND=sqlite` in the
server environment and restart. SQLite uses built-in `node:sqlite` on
Node 22.13 or newer and requires no separate database service.

The diary lives at `.data/meal-diary/diary.sqlite` by default. On first
startup, macro imports the existing `diary.json` once, preserving meal IDs
and leaving that file intact. Future diary changes go to SQLite. Switching
back to JSON reads the old snapshot. Export or otherwise preserve newer
meals first. Google Health and the other local stores use their existing
storage paths.

## Backup `.data/`

Stop the app, then copy the directory:

```bash
tar -czf macro-data-backup.tgz .data
```

For Docker, stop the service with `docker compose stop`. Before removing the
container, run `docker compose cp ownmacro:/app/.data ./macro-data-backup`.

For a Node install, restore by extracting the archive into the `macro` directory while the
app is stopped. `.data/` holds the local meal diary, food cache, recipes,
pantry, tokens, and optional API keys. Treat backups as private health data.

## Optional Google Health OAuth

Skip this unless you want Google Health reads or explicit Google writes.

1. Create a Google Cloud project and enable the Google Health API.
2. Configure the OAuth consent screen and add your Google account as a user.
3. Create a **Web application** OAuth client.
4. Add the redirect URI that matches `GOOGLE_REDIRECT_URI` in `.env`.
5. Put the client ID and secret in `.env`, restart, then connect from the app.

Google Health writes happen only after you review a meal and submit it.
The local JSON diary remains available if Google is disconnected.

## Optional AI models

Manual logging works without a model. Ask the owner before enabling an
external provider. AI requests may include meal descriptions, nutrition
context, photos, or receipts, depending on the feature used.

For a local [Ollama](https://docs.ollama.com/api/openai-compatibility) server
running on the same host as a native Node install, add to your server
environment and restart macro:

```dotenv
LLM_BASE_URL=http://127.0.0.1:11434/v1
LLM_MODEL=your-installed-model
LLM_PROTOCOL=chat-completions
```

Use the exact name of a model already installed on the server. A hosted model
or gateway uses the same settings with its HTTPS API base URL and, if
required, `LLM_API_KEY`. Set `LLM_MODEL` to the model name or alias accepted by your endpoint.
Leave `LLM_API_KEY` unset for endpoints that do not require a key.
Do not put credentials in the URL.

| Connection | `LLM_PROTOCOL` | Example `LLM_BASE_URL` |
| --- | --- | --- |
| Ollama or other local OpenAI-compatible server | `chat-completions` | `http://127.0.0.1:11434/v1` for Ollama |
| [Claude](https://platform.claude.com/docs/en/build-with-claude/working-with-messages) | `anthropic-messages` | `https://api.anthropic.com/v1` |
| [Gemini](https://ai.google.dev/gemini-api/docs/openai) | `chat-completions` | `https://generativelanguage.googleapis.com/v1beta/openai/` |
| [Grok](https://docs.grok.com/overview) | `responses` | `https://api.grok.com/v1` |
| [OpenRouter](https://openrouter.ai/docs/api_reference/overview) | `chat-completions` | `https://openrouter.ai/api/v1` |
| [LiteLLM](https://docs.litellm.ai/docs/proxy/client_setup/overview) or another self-hosted gateway | `chat-completions` | Your gateway’s private API base URL |

Use a gateway when a model provider speaks a different API or needs its own
authentication flow. The gateway manages provider credentials. An agent that
installs macro and the model endpoint that macro uses are independent choices.

Use an endpoint reachable **from the macro process**. In Docker, container
loopback belongs to the container. Use a private endpoint reachable from that
network. If a trusted private Docker connection is HTTP, explicitly set
`LLM_ALLOW_INSECURE_HTTP=true`; prefer HTTPS for other remote endpoints.

Pick a vision-capable model for photos. Choose a tool-capable model for
chat access to the local diary and pantry. With `LLM_TOOLS=false`, chat can
answer without fetching those tool results. PDF receipts require a
document-capable Responses or Anthropic Messages endpoint. With a Chat Completions connection,
use receipt text or a photo. OpenAI image cutouts are disabled when a custom
model is selected; photos still use the configured vision model for estimates.

To use OpenAI directly, leave the custom model settings unset and set
`OPENAI_API_KEY` or save the key through **Settings → AI meal tools**. Set
`OPENAI_MEAL_MODEL` to choose an OpenAI model. Keep all credentials server-side.

Run `npm run doctor` to validate model configuration without sending a
request. Once the owner opts in, try a synthetic meal description to verify
the selected model before sharing real meal data.

## Optional extras

- USDA barcode enrichment: set `USDA_FDC_API_KEY`.
- ArcadeDB graph: leave `HEALTH_GRAPH_ENABLED=false` unless you run ArcadeDB.

## License

See `LICENSE`. Personal and household self-hosting of macro is allowed.
Redistribution, resale, and public SaaS hosting of this Own Macro template
are not allowed.
