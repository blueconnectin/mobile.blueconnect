# Invoice within Mobile PWA

The launcher opens `/invoice/`, covered by Mobile's root PWA scope. Ordinary browser tabs still display the browser address bar; only an installed standalone PWA hides it.

The gateway forwards only allowlisted routes to `https://payment.blueconnect.id`. Invoice's own backend continues to validate passwords, session signatures, roles, and submitted invoice data. No accounts or invoice records are copied. The independent Invoice domain is unchanged.

Invoice's `__Host-blueconnect_session` cookie is represented on Mobile as the host-only, Secure, HttpOnly `__Secure-mobile_invoice_session` cookie with Path=/invoice/. Only that cookie is forwarded to Invoice under the original name, and no Mobile, Firebase or Project credentials are forwarded. Login/logout updates are rewritten in both directions. A login on payment.blueconnect.id does not automatically sign in the Mobile copy.

The same-origin request form runs at `/invoice/request-form`; API URLs and local draft/list keys are namespaced. Document links to Drive remain external and may open browser UI. Invoice's own installer and service worker registration are excluded, so they cannot claim the Mobile root. All gateway responses use no-store.

Automated tests cover routing, same-origin POST checks, cookie isolation, HTML rewrites, iframe policy and redirect restrictions. A browser check uses the Invoice UI and request-form source with a stub backend: login, cookie storage, form autofill, wizard navigation, session restoration and logout. It does not create real accounts or invoices or submit payments.

Device trial: fully close and reopen the installed Mobile PWA, tap Invoice, sign in using the existing Invoice credentials, open its normal screens and return with the phone Back control. Check actual draft saving and uploads with an authorized user before relying on this entry point for routine submissions.

Rollback: change the launcher link back to https://payment.blueconnect.id. The standalone Invoice PWA remains available.
