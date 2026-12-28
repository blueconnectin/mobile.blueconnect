import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readBoundedBody,readBoundedText} from '../public/request-body.js';
import {invoiceGateway} from '../public/invoice-gateway.js';
import {gudangGateway} from '../public/gudang-gateway.js';
const base='https://mobile.blueconnect.id';
const request=(path,body,declared)=>new Request(base+path,{method:'POST',headers:{Origin:base,'Content-Type':'application/json',...(declared===undefined?{}:{'Content-Length':declared})},body,duplex:'half'});
const stream=(count,size)=>new ReadableStream({pull(c){if(count--<=0)c.close();else c.enqueue(new Uint8Array(size).fill(65));}});
test('bounded text preserves UTF-8 across split chunks',async()=>{
 const bytes=new TextEncoder().encode('{"nama":"é"}');
 const body=new ReadableStream({start(c){for(const b of bytes)c.enqueue(Uint8Array.of(b));c.close();}});
 assert.equal(await readBoundedText(request('/api/test',body),bytes.length),'{"nama":"é"}');
});
test('reject oversized declared and actual bytes independently',async()=>{
 await assert.rejects(readBoundedBody(request('/api/test','{}','999'),12),RangeError);
 await assert.rejects(readBoundedBody(request('/api/test',stream(4,4),'2'),12),RangeError);
 assert.equal((await readBoundedBody(request('/api/test',stream(3,4)),12)).length,12);
});
test('invoice and warehouse limit streamed payloads without content length',async()=>{
 const never=()=>assert.fail('must not forward oversized bytes');
 const a=await invoiceGateway(request('/invoice/api/submissions',stream(15,1024*1024)),never);
 assert.equal(a.status,413);
 const b=await gudangGateway(request('/gudang/api/gudang',stream(17,4096)),never);
 assert.equal(b.status,413);
});
test('invoice preserves exact authorized JSON payload bytes',async()=>{
 const payload='{"action":"submit","note":"é"}';
 const r=await invoiceGateway(request('/invoice/api/submissions',payload),async(url,options)=>{
  assert.equal(new TextDecoder().decode(options.body),payload);
  assert.equal(options.headers.get('Origin'),'https://payment.blueconnect.id');
  return Response.json({ok:true});
 });
 assert.equal(r.status,200);
});
