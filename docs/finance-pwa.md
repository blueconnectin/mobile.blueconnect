# Finance in the Mobile PWA

The launcher opens `/finance/` within Mobile's installed root scope. Standalone `finance.blueconnect.id` continues to work. A regular browser tab retains its browser address bar; an installed Mobile PWA can stay standalone on this path. No back banner or nested iframe is added.

The fixed-origin gateway permits only Finance's entry page, CSS, JS, brand icons, and POST `/api/finance`. Asset links and API URLs are rewritten. Redirects, cookies, arbitrary endpoints, cross-origin writes, and oversized bodies are refused. Only the explicit Finance Firebase bearer token is forwarded to Finance's existing backend, which retains its admin authorization checks. Finance uses a named Firebase app (`blueconnect-finance`) to isolate its browser session from legacy Mobile Firebase state. There is no automatic account linking.

Validation: gateway tests cover routing, scope, rewrite, credential filtering, backend access denials, cross-origin/oversized requests, and upstream failure. Browser fixtures cover 390px/1440px layouts, password toggle, failed login retry, dashboard entry and sign-out with mocked Firebase. Actual device standalone chrome and real administrator sign-in must be verified on a phone.
