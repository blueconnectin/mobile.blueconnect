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

test('central login is primary; public routes stay separate and legacy management remains reachable',()=>{assert.match(html,/<a class="central-account" id="central-account" href="\/account\.html">Masuk Akun BCI/);const publicSection=html.split('class="app-section public-section"')[1].split('</section>')[0];for(const app of ['invoice','administrasi','followup'])assert(publicSection.includes('href="/'+app+'/"'));const legacy=html.split('<details class="app-section legacy-section">')[1].split('</details>')[0];assert(legacy.includes('href="/management.html"'));assert(!publicSection.includes('/management.html'));});
