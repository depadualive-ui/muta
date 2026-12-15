# Security notes

Muta is a local desktop app and a portfolio case study, not a multi-tenant SaaS. By default the
LLM engine is the **DeepSeek API** (HTTPS); an optional local engine uses Ollama when
`MUTA_ENGINE=ollama`.

## Threat model

The sidecar Node server binds to `127.0.0.1` and is intended to be reached only by the desktop app or a local browser tab. It is not designed to be exposed directly to the internet.

The public demo at `muta-demo.pages.dev` is different: it runs a synthetic API with no real mailbox, tokens or user data.

## Controls in the repository

- The sidecar listens on `127.0.0.1`, not `0.0.0.0`.
- Google sessions are under `~/.muta`. On Windows they are encrypted at rest with DPAPI (CurrentUser); a legacy plaintext `google-sessions.json` is migrated and overwritten on first load. On non-Windows development builds the file stays plain JSON with `0600` permissions.
- Session cookies are `HttpOnly` and `SameSite=Lax`.
- OAuth uses PKCE, a random `state`, a 10-minute expiry and a bounded state map.
- `google-oauth.json`, `.env`, sessions, installers and generated directories are ignored by Git.
- Mutating requests carrying an `Origin` header are limited to the local app origin.
- Browser requests marked `Sec-Fetch-Site: cross-site` are rejected for `/api/*` (the Google OAuth callback is the only exception).
- MCP permission identities are derived on the server from the linked session (or `local`), never from a client-supplied `userId`; the policy is re-checked when an approved tool is called.
- Tuki only requests Gmail/Calendar tools when the client sets `useGmail`/`useCalendar`; without them no mailbox or calendar context is fetched.
- The DeepSeek API key is stored in `~/.muta/deepseek.json` encrypted with DPAPI (CurrentUser) on Windows; on non-Windows development builds it is plain JSON with `0600`. `GET /api/engine` never returns the key. The environment variable `DEEPSEEK_API_KEY`, if set, takes precedence.
- Prompts are sent over HTTPS to `https://api.deepseek.com` (or `DEEPSEEK_BASE_URL`) with the bearer key. The key is not sent anywhere else.
- Private desktop builds may bundle `runtime/google-oauth.json` (a desktop OAuth client configuration) as a Tauri resource; it is gitignored and never committed. A user-specific `~/.muta/google-oauth.json` takes precedence. The OAuth client secret in a desktop client is not treated as confidential by Google, but the private installer should still not be redistributed publicly.
- JSON bodies are capped at 8 MiB and invalid JSON returns `400`.
- Static file serving resolves paths and rejects anything outside `dist`, including symlink escapes.
- Tauri has a Content Security Policy and its capability list is limited to `core:default`, notifications and `http://127.0.0.1:4700`.
- The public demo is marked **MODO DEMO · DATOS FICTICIOS** and does not call DeepSeek, Ollama or Gmail.

## Known limits

- The local API has no user authentication beyond the app's local demo login. Do not expose port `4700`. The `Sec-Fetch-Site` check protects browser sessions from cross-site requests, not from other local processes.
- There is no rate limiting on the local sidecar.
- Plugins and MCP servers are trusted local code. The MCP command allowlist reduces accidental execution but is not a sandbox. MCP permissions apply to the local OS profile or linked Google account, not to each demo login.
- Google OAuth in this prototype is a testing client; external users need to be added as test users or the app needs Google verification.
- The public demo is intentionally simulated; it does not prove model quality or Gmail integration by itself.
- The Windows installer is not code-signed in this prototype.
- With the default DeepSeek engine, incident texts, chat messages and any mail/calendar context included in the prompt leave the machine and are processed by DeepSeek. The local model-first privacy model only applies with `MUTA_ENGINE=ollama`; data-minimisation and a provider/DPA review are required before real company data.
- Vision with DeepSeek depends on the configured model supporting image input; otherwise the API returns an explicit error.

## Secrets

No Google client secret, refresh token, API key or session file is tracked in Git. If a secret is ever committed, rotate it and remove it from history before publishing.

## Report

For a security issue, contact `substanze@substanze.ai` rather than opening a public issue with exploit details.
