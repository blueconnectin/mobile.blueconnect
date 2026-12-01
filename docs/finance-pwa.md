# Finance in Mobile PWA

The launcher opens `/finance/` within Mobile's installed scope, with no back banner or nested iframe. Standalone Finance continues to work; a normal browser tab still shows browser chrome.

The fixed-origin gateway permits only Finance's entry page, CSS, JS, brand icons and POST `/api/finance`. It rewrites assets, API paths and the root manifest. Cross-origin writes, arbitrary routes, redirects and oversized requests are rejected. Firebase tokens and other app cookies are never forwarded.

Finance's independent email/password backend owns authentication and account permissions. The gateway maps only `__Secure-mobile_finance_session` (Path=/finance/, HttpOnly, Secure, SameSite=Lax) to upstream `__Host-finance_session`, and maps its Set-Cookie/deletion back. Finance checks sessions on every financial request. No automatic account linking is performed.

Tests cover routes, rewritten assets, cookie path/filtering/deletion, identity filtering, backend errors and origin/body limits. A local browser test exercised setup, login, account creation, password reset, session reload, logout and non-admin restrictions with real auth code and in-memory Sheets; no production credentials or transactions were used.
