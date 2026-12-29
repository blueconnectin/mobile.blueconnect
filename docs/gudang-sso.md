# Gudang SSO
- Default off unless GUDANG_SSO_ENABLED is exactly true in production.
- Central verified active BCI member + explicit native Gudang email/password proof once. No accounts or roles are automatically created or mapped by email. Native ADMIN requires a central admin; Gudang staff keep the native GUDANG role.
- Central token goes only in HTTPS POST to the fixed native gateway and server verification call to /api/gudang/identity. No native session token is returned to JavaScript. Cookie stays scoped to /gudang/.
- Gudang administrator can revoke a link; existing linked sessions then fail, while manual login remains available. Central logout only closes a linked Gudang session, not a manual one. Disabling native account or changing password continues to invalidate applicable sessions. Central membership removal stops new exchanges; existing linked sessions remain bounded by the native eight-hour lifetime or link revocation.
- Gudang Apps Script needs script.external_request scope for the exact identity callback. Authorize via the owner if required; verify authConfig and protected endpoints before enabling the feature. Keep the old deployment available until tested. Turn GUDANG_SSO_ENABLED off for rollback without removing links or Gudang data.
- No spreadsheet changes occur until explicit pairing; then Portal_Gudang_Links and a session metadata column are added. No material, warehouse, movement, or permissions data is rewritten.

Owner editor: run testGudangPortalConnection to explicitly request only the external-request scope, send a synthetic invalid token to the exact central identity callback, and verify HTTP 401/403. Do not run setup or password reset.
