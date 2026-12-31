import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const config=fs.readFileSync(new URL('../public/_headers',import.meta.url),'utf8');
test('Only explicitly listed existing public images and CSS are cached, all other routes default no-store',()=>{
 const blocks=config.trim().split(/\n(?=\/)/);
 assert.match(blocks[0],/^\/\*\n/);
 assert.match(blocks[0],/Cache-Control: no-store/);
 assert.match(blocks[0],/Content-Security-Policy:/);
 for(const block of blocks.slice(1)){
  const p=block.split('\n')[0];assert.match(p,/^\/(?:icons\/[a-zA-Z0-9/-]+\.(?:webp|png|svg)|[a-z-]+\.css)$/);
  assert.ok(fs.existsSync(new URL('../public'+p,import.meta.url)),p);
  assert.match(block,/! Cache-Control\n  Cache-Control: private, max-age=(?:300|3600)\b/);
 }
});
