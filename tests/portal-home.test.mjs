import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const html=fs.readFileSync(new URL('../public/index.html',import.meta.url),'utf8');
test('portal retains all seven active internal applications including current Project',()=>{
 for(const app of ['invoice','project','finance','gudang','hr','administrasi','followup'])assert(html.includes('href="/'+app+'/"'),app);
 const routes=JSON.parse(fs.readFileSync(new URL('../public/_routes.json',import.meta.url)));
 assert(routes.include.includes('/project/*'));
});
test('external Starlite tools retain links and safe tab behavior',()=>{
 for(const hostname of ['ai-network-monitoring.starliteindonesia.com','partner.starliteindonesia.com','sales.starliteindonesia.com'])assert(html.includes('https://'+hostname),hostname);
 assert(html.includes('href="https://starliteindonesia.com/payment-billing"'));
 assert(!html.includes('href="https://starliteindonesia.com/payment-billing/confirmation-payment"'));
 assert.equal((html.match(/target="_blank" rel="noopener noreferrer"/g)||[]).length,4);
});
test('all portal artwork references exist, native manifest remains',()=>{
 for(const match of html.matchAll(/src="(\/icons\/[^"]+)"/g))assert(fs.existsSync(new URL('../public'+match[1],import.meta.url)),match[1]);
 assert(html.includes('href="/manifest.webmanifest"'));
});

test('login is the first view at both root and existing account path; there are no visible shortcuts in static markup',()=>{
 assert.equal(html,fs.readFileSync(new URL('../public/account.html',import.meta.url),'utf8'));
 assert.match(html,/<section class="login-shell" id="login" hidden>/);
 assert.match(html,/<section id="account" hidden/);
 assert.doesNotMatch(html,/id="session-loading"|Memeriksa sesi|Memeriksa akses…/);
 for(const id of ['work-cards','operasional','starlite'])assert.match(html,new RegExp('id="'+id+'"[^>]*hidden'));
 assert.equal((html.match(/<strong>Invoice<\/strong>/g)||[]).length,1);
 assert.equal((html.match(/<strong>Administrasi<\/strong>/g)||[]).length,1);assert(!html.includes('id="operasional-2"'));
 assert(!html.includes('class="workspace-direct"'));assert(!html.includes('class="legacy-section"'));
 assert(!html.includes('<span aria-hidden="true">›</span>'));assert(!html.includes('<span aria-hidden="true">→</span>'));
 assert(!html.includes('<style>'),'CSP permits only external stylesheets');
});
