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
 assert.equal((html.match(/target="_blank" rel="noopener noreferrer"/g)||[]).length,3);
});
test('all portal artwork references exist, native manifest remains',()=>{
 for(const match of html.matchAll(/src="(\/icons\/[^"]+)"/g))assert(fs.existsSync(new URL('../public'+match[1],import.meta.url)),match[1]);
 assert(html.includes('href="/manifest.webmanifest"'));
});

test('management card is in the internal application grid, not the header',()=>{const internal=html.split('<section class="app-section" aria-labelledby="internal-title">')[1].split('</section>')[0];assert.match(internal,/<a class="app app-wide" href="\/management\.html"/);assert(!html.split('</header>')[0].includes('/management.html'));});
