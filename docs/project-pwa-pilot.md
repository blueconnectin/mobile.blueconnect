# Project inside Mobile PWA: pilot

The public launcher opens `/project/` in its existing window. This stays under Mobile's origin and root manifest scope, so an already installed Mobile PWA can retain standalone mode. Opening this URL from a regular browser does not hide browser chrome.

`public/project-gateway.js` proxies only the fixed Project origin and a small allowlist of Project resources. Mobile itself never grants a Project role: Project's normal login, session validation, and API checks remain authoritative. Mobile cookies and bearer credentials are not forwarded. Same-origin POST checks run before replacing the upstream Origin for Project's RPC.

HTML and script resource paths are rewritten into `/project/`. The Project session token uses `MOBILE_PROJECT_SESSION_TOKEN` in Mobile storage; sessions on project.blueconnect.id do not automatically transfer. Project's installer/manifest is excluded from the proxied page so it cannot register a root Project service worker. Responses are never cached by this gateway. Navigation back uses the device/browser Back control; no Mobile return link is injected.

Tests cover fixed upstream paths, RPC origin checks, resource rewriting, credential/header filtering, service worker blocking, and external redirect rejection. A local Chromium phone viewport check renders captured Project assets, checks navigation and submits dummy credentials against a stub RPC only. It does not verify an actual account or an installed device's standalone behavior.

Device trial: open installed Mobile → Project → login with a Project account → open a project → refresh → return using the device Back control. Check the address bar is absent in standalone mode. Project documentation downloads/Drive links can intentionally leave the PWA. Invoice and Finance still use their original external links.

Rollback: set the launcher Project href back to https://project.blueconnect.id; the independent Project site is untouched.
