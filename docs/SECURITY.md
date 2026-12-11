# Security notes

Muta is a local-first desktop app and a portfolio case study, not a multi-tenant SaaS.

## Threat model

The sidecar Node server binds to `127.0.0.1` and is intended to be reached only by the desktop app or a local browser tab. It is not designed to be exposed directly to the internet.

The public demo at `muta-demo.pages.dev` is different: it runs a synthetic API with no real mailbox, tokens or user data.

## Controls in the repository

- The sidecar listens on `127.0.0.1`, not `0.0.0.0`.
- Google sessions are stored under `~/.muta` with `0600` permissions when written.
- Session cookies are `HttpOnly` and `SameSite=Lax`.
- OAuth uses PKCE, a random `state`, a 10-minute expiry and a bounded state map.
- `google-oauth.json`, `.env`, sessions, installers and generated directories are ignored by Git.
- Mutating requests carrying an `Origin` header are limited to the local app origin.
- JSON bodies are capped at 8 MiB and invalid JSON returns `400`.
- Static file serving resolves paths and rejects anything outside `dist`, including symlink escapes.
- Tauri has a Content Security Policy and its capability list is limited to `core:default`, notifications and `http://127.0.0.1:4700`.
- The public demo is marked **MODO DEMO · DATOS FICTICIOS** and does not call Ollama or Gmail.

## Known limits

- The local API has no user authentication beyond the app's local demo login. Do not expose port `4700`.
- There is no rate limiting on the local sidecar.
- Plugins and MCP servers are trusted local code. The MCP command allowlist reduces accidental execution but is not a sandbox.
- Google OAuth in this prototype is a testing client; external users need to be added as test users or the app needs Google verification.
- The public demo is intentionally simulated; it does not prove model quality or Gmail integration by itself.
- The Windows installer is not code-signed in this prototype.

## Secrets

No Google client secret, refresh token, API key or session file is tracked in Git. If a secret is ever committed, rotate it and remove it from history before publishing.

## Report

For a security issue, contact `substanze@substanze.ai` rather than opening a public issue with exploit details.
