# Gudang in Blueconnect Mobile

The Gudang card opens `/gudang/` inside the existing Mobile PWA scope. The gateway proxies only fixed assets and `/api/gudang` from `https://gudang.blueconnect.id`. It does not use an iframe or serve Apps Script HTML, so no Google Apps Script banner appears. Apps retain independent login accounts.

Warehouse cookies are mapped from `__Host-gudang_session` at the standalone host to `__Secure-mobile_gudang_session` with Path=/gudang/, HttpOnly, Secure, SameSite=Lax. No Finance, Project, Invoice or portal cookies/bearers are forwarded. APIs accept only same-origin JSON POST with a bounded body and return no-store JSON. Unexpected upstream HTML is refused. The Mobile manifest replaces the standalone manifest within the gateway.

Cloudflare Pages for GudangBCI, the GUDANG_APPS_SCRIPT_URL backend Secret and custom domain gudang.blueconnect.id must be activated by the Cloudflare account owner before the application can open. Until then the gateway shows a recovery page rather than a blank or unrelated document. Existing apps/routes are unchanged.

The Google deployment currently remains MYSELF. A separate explicit owner approval is pending before allowing server-to-server requests without Google login. The session-protected application API is prepared and tested, but production connectivity is not yet enabled. The Cloudflare hosting/domain and backend Secret also remain owner setup steps.
