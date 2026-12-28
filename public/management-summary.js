// Read-only management aggregation. Existing source authorization remains mandatory.
import {hrGateway,hrRequestCookie} from './hr-gateway.js';
import {financeGateway,financeRequestCookie} from './finance-gateway.js';
import {gudangGateway,gudangRequestCookie} from './gudang-gateway.js';
import {administrasiGateway,administrasiRequestCookie} from './administrasi-gateway.js';
import {invoiceGateway,invoiceRequestCookie} from './invoice-gateway.js';
import {projectGateway} from './project-gateway.js';
import {followupGateway} from './followup-gateway.js';
import {readBoundedText} from './request-body.js';
import './management-vendor/billing.js';
import './management-vendor/activity.js';
export const MANAGEMENT_SOURCES=['finance','hr','gudang','invoice','followup','project','administrasi'];
const error=(message,status=502)=>Object.assign(Error(message),{status});
const requireValue=(value,condition)=>{if(!condition)throw error('SOURCE_FORMAT');return value;};
const number=v=>requireValue(v,typeof v==='number'&&Number.isFinite(v)&&Math.abs(v)<=Number.MAX_SAFE_INTEGER);
const count=v=>requireValue(v,Number.isSafeInteger(v)&&v>=0);
const arr=v=>requireValue(v,Array.isArray(v));
const money=v=>v===null?null:number(v);
const monthNow=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Jakarta',year:'numeric',month:'2-digit'}).format(new Date()).slice(0,7);
const record=(label,value,kind='count')=>({label,value,kind});
const routeMap={
 finance:[financeGateway,financeRequestCookie,'/finance/api/finance'],
 hr:[hrGateway,hrRequestCookie,'/hr/api/hr'],
 gudang:[gudangGateway,gudangRequestCookie,'/gudang/api/gudang'],
 administrasi:[administrasiGateway,administrasiRequestCookie,'/administrasi/api/admin'],
 invoice:[invoiceGateway,invoiceRequestCookie,'/invoice/api/portal']
};
async function call(request,gateway,path,body,extra={},fetchUpstream=fetch){
 const origin=new URL(request.url).origin;
 const headers=new Headers({Origin:origin,...extra});
 if(body!==undefined)headers.set('Content-Type','application/json');
 const response=await gateway(new Request(origin+path,{method:body===undefined?'GET':'POST',headers,...(body===undefined?{}:{body:JSON.stringify(body)})}),fetchUpstream);
 if(response.status===401||response.status===403)throw error('SOURCE_AUTH',401);
 if(!response.ok||!(response.headers.get('Content-Type')||'').includes('application/json'))throw error('SOURCE_UNAVAILABLE',503);
 let data;try{data=JSON.parse(await readBoundedText(response,12*1024*1024));}catch{throw error('SOURCE_FORMAT');}
 if(!data||typeof data!=='object'||data.error||data.ok===false){
  if(/AUTH_REQUIRED|ADMIN_REQUIRED|SESSION_EXPIRED|UNAUTHENTICATED/.test(String(data?.error?.code||data?.error)))throw error('SOURCE_AUTH',401);
  throw error('SOURCE_UNAVAILABLE',503);
 }
 return data;
}
export async function managementSummary(request,source,fetchUpstream=fetch){
 const month=monthNow(), now=new Date().toISOString();
 const cookie=request.headers.get('Cookie')||'';
 let metrics=[],scope='Saat ini',warning=false,chart=null;
 const item=routeMap[source];
 const native=async(body,path=item?.[2])=>call(request,item[0],path,body,{Cookie:cookie},fetchUpstream);
 if(item&&!item[1](cookie))throw error('SOURCE_AUTH',401);
 if(source==='finance'){
  const [d,c,i]=await Promise.all([native({action:'dashboard',month}),native({action:'cashAccounts'}),native({action:'invoices'})]);
  requireValue(d,d.month===month); const review=i.review;
  metrics=[record('Saldo kas tercatat',money(c.total),'money'),record('Pemasukan bulan ini',money(d.income),'money'),record('Pengeluaran bulan ini',money(d.expense),'money'),record('Tagihan belum lunas',money(review.outstanding),'money'),record('Tagihan lewat tempo',money(review.overdue),'money')];
  warning=d.quality?.complete!==true||review.complete!==true||c.quality?.complete!==true;
  chart={type:'compare',values:[{label:'Masuk',value:number(d.income)},{label:'Keluar',value:number(d.expense)}],kind:'money'};
  scope='Bulan berjalan · saldo dan tagihan saat ini';
 }else if(source==='hr'){
  const d=await native({action:'dashboardRead',period:month});
  requireValue(d,d.period===month);
  metrics=[record('Pegawai aktif',count(d.headcount.active)),record('Kontrak berakhir 30 hari',count(d.contracts.expiring)),record('Kontrak telah berakhir',count(d.contracts.expired)),record('Kontrak perlu ditinjau',count(d.contracts.review))];
 }else if(source==='gudang'){
  const d=await native({action:'bootstrap'}),s=d.summary;requireValue(d,d.month===month);
  metrics=[record('Material aktif',count(s.materials)),record('Stok menipis',count(s.low)),record('Transaksi masuk',count(s.inbound)),record('Transaksi keluar',count(s.outbound)),record('Transfer',count(s.transfer))];
  chart={type:'compare',values:[{label:'Masuk',value:s.inbound},{label:'Keluar',value:s.outbound},{label:'Transfer',value:s.transfer}],kind:'count'};
  scope='Stok saat ini · transaksi bulan berjalan';
 }else if(source==='invoice'){
  const me=await native(undefined,'/invoice/api/me');
  if(!['ADMIN','FINANCE'].includes(me.role))throw error('SOURCE_AUTH',401);
  const d=await native({action:'dashboard',months:1});requireValue(d,typeof d.from==='string'&&d.from.slice(0,7)===month);
  const rows=arr(d.records).filter(r=>typeof r.requestDate==='string'&&r.requestDate.slice(0,7)===month);
  metrics=[record('Pengajuan bulan ini',count(rows.length)),record('Menunggu persetujuan',count(rows.filter(r=>r.status==='SUBMITTED').length)),record('Disetujui belum dibayar',money(d.totals.outstanding),'money'),record('Terbayar bulan ini',money(d.totals.paid),'money')];
  scope='Bulan berjalan';
 }else if(source==='administrasi'){
  const d=await native({action:'workflowBootstrap'});
  const rows=arr(d.requests);
  metrics=[record('Pengajuan perlu diproses',rows.filter(x=>['Diajukan','Diproses'].includes(x.STATUS)).length),record('Pengajuan disetujui',rows.filter(x=>x.STATUS==='Disetujui').length),record('Surat tercatat',arr(d.generated).length)];
  scope='Seluruh data tercatat';
 }else if(source==='project'){
  const token=request.headers.get('X-Management-Project-Session')||'';
  if(!token||token.length>1024||/\s/.test(token))throw error('SOURCE_AUTH',401);
  const rpc=method=>call(request,projectGateway,'/project/api/rpc',{protocol:1,method,args:[token],sessionToken:token},{},fetchUpstream);
  const session=(await rpc('checkSession')).result;
  if(session?.authenticated!==true||session?.user?.role!=='ADMIN')throw error('SOURCE_AUTH',401);
  const d=(await rpc('getDashboard')).result;
  const fwa=d?.projectType==='FWA';
  const values=fwa?Object.values(d?.progress||{}):['FEEDER','ODC','ODP','TIANG'].map(k=>d?.progress?.[k]);
  if(!values.length||!values.every(v=>v&&Number.isSafeInteger(v.total)&&Number.isSafeInteger(v.complete)&&v.total>=v.complete&&v.complete>=0))throw error('SOURCE_SCOPE',422);
  const total=values.reduce((a,v)=>a+v.total,0),complete=values.reduce((a,v)=>a+v.complete,0);
  metrics=[record(fwa?'Paket dokumentasi PO':'Objek PO terpilih',count(total)),record('Dokumentasi lengkap',count(complete)),record('Belum lengkap',count(total-complete))];
  chart={type:'progress',values:[{label:'Lengkap',value:complete},{label:'Belum lengkap',value:total-complete}],kind:'count'};
  scope=(fwa?'FWA':'FTTH')+' · PO aktif pada akun Project';
 }else if(source==='followup'){
  const key=request.headers.get('X-Followup-Key')||'';
  if(!key||key.length>1024||/\s/.test(key))throw error('SOURCE_AUTH',401);
  const d=await call(request,followupGateway,'/followup/api/sync/state',undefined,{'X-Followup-Key':key},fetchUpstream);
  const records=arr(d.customers).map(globalThis.Billing.normalizePayment),names=arr(d.officers);
  const s=globalThis.FollowupActivity.summarizeBilling(records),history=globalThis.FollowupActivity.historicalSummary(records,names,new Date(),s),work=globalThis.FollowupActivity.workQueue(records,new Date(),s);
  metrics=[record('Follow-up kumulatif',count(history.total)),record('Tagihan aktif',count(work.active)),record('Belum ditindaklanjuti',count(work.pending)),record('Menunggu verifikasi bayar',count(work.verify)),record('Sudah bayar terverifikasi',count(s.paid.length))];
  chart={type:'progress',values:[{label:'Aktif ditindaklanjuti',value:count(s.followedUp)},{label:'Belum ditindaklanjuti',value:count(work.pending)}],kind:'count'};
  scope='Tagihan aktif dan riwayat kumulatif';
 }else throw error('NOT_FOUND',404);
 return {source,scope,asOf:now,metrics,chart,warning};
}
