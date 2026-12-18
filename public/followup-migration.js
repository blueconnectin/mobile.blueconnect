'use strict';
// An explicit, one-time copy. Old-origin storage is never modified or removed.
if (location.pathname === '/followup/' || location.pathname === '/followup/index.html') {
 const key='bci-mobile-followup-v1';
 const section=document.createElement('section');
 const message=document.createElement('p');
 const button=document.createElement('button');button.type='button';button.textContent='Pindahkan data perangkat lama';
 message.textContent='Pernah memakai Follow Up di alamat lama? Pindahkan data dari browser yang sama, atau hubungkan akses tim melalui menu sinkronisasi.';
 section.append(message,button);document.querySelector('nav').after(section);
 let popup=null,nonce='',timer;
 function stop(){clearTimeout(timer);nonce='';button.disabled=false;}
 button.addEventListener('click',()=>{
  if(localStorage.getItem(key)){message.textContent='Sudah ada data di BCI Mobile. Pemindahan dihentikan agar data tidak tertimpa. Gunakan sinkronisasi tim atau cadangan untuk memeriksa kedua data.';return;}
  nonce=crypto.randomUUID();popup=window.open('https://blueconnectin.github.io/FollowupBCI/mobile-transfer.html#'+nonce,'_blank');
  if(!popup){stop();message.textContent='Izinkan jendela baru untuk memindahkan data.';return;}
  button.disabled=true;message.textContent='Konfirmasikan pemindahan pada halaman lama. Data lama tetap tersimpan.';
  timer=setTimeout(()=>{stop();message.textContent='Waktu pemindahan habis. Silakan coba lagi.';},180000);
 });
 window.addEventListener('message',event=>{
  if(!nonce||event.origin!=='https://blueconnectin.github.io'||event.source!==popup||event.data?.nonce!==nonce||event.data?.type!=='bci-followup-transfer')return;
  try{
   if(localStorage.getItem(key))throw Error('Sudah ada data di BCI Mobile; data tersebut tidak ditimpa.');
   const raw=event.data.raw;
   if(typeof raw!=='string'||raw.length>5*1024*1024)throw Error('Data tidak dapat dipindahkan. Gunakan cadangan di aplikasi lama.');
   const data=validateBackup(JSON.parse(raw));
   if(data.connection?.token){
    if(data.connection.endpoint!=='https://hkcripmvqnkxuzyimvvh.supabase.co/functions/v1/followup-sync'||typeof data.connection.token!=='string'||!Array.isArray(data.connection.pending))throw Error('Konfigurasi sinkronisasi lama tidak dikenali.');
    data.connection.endpoint=location.origin+'/followup/api/sync';
   }
   localStorage.setItem(key,JSON.stringify(data));
   event.source.postMessage({type:'bci-followup-transfer-done',nonce},event.origin);stop();location.reload();
  }catch(error){stop();message.textContent=error.message+' Data lama tetap aman.';}
 });
 try{if(localStorage.getItem(key))section.hidden=true;}catch{section.hidden=true;}
}
