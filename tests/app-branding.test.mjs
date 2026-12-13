import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {applyAppBranding} from '../public/app-branding.js';
const examples={invoice:['/invoice/icons/payment-logo-transparent-v4.png?x=1','invoice-v1.webp'],project:['/project/Project_logo.png?v=1','project-v1.webp'],finance:['/finance/icons/finance-logo.webp?v=1','finance-v1.webp'],gudang:['icons/gudang-logo.webp','gudang-v1.webp'],hr:['icons/hr-logo.webp','hr-v2.webp'],administrasi:['icons/admin-logo.png','administrasi-v2.webp']};
for(const [app,[path,icon]] of Object.entries(examples))test(app+' chrome uses the existing card artwork and preserves external documents',()=>{
 const html=applyAppBranding('<img src="'+path+'"><a href="https://drive.google.com/file/d/document">Dokumen</a><img src="https://example.test/'+path.split('/').pop()+'">',app);
 assert(html.includes('src="/icons/apps/'+icon+'"'));
 assert(html.includes('https://drive.google.com/file/d/document'));
 assert(html.includes('https://example.test/'));
 assert(fs.existsSync(new URL('../public/icons/apps/'+icon,import.meta.url)));
});
test('legacy HR SVG identity is replaced without touching navigation icons',()=>{
 const html=applyAppBranding('<span class="logo"><svg><path/></svg></span><button><svg><path/></svg></button>','hr');
 assert(html.includes('hr-v2.webp'));assert(html.includes('<button><svg>'));
});
