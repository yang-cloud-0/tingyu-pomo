'use strict';
let timer=null,attempt=0;
async function openArena(){await Editor.Message.request('scene','open-scene',"d459e75f-84d2-4f58-9b7b-8ed3c088ea44");console.log('[tingyu-tools] Arena scene opened');}
exports.methods={openArena};
exports.load=function(){
 if(process.argv.some(arg=>arg==='--build'||arg.startsWith('--build=')))return;
 timer=setInterval(async()=>{
  if(++attempt>120){clearInterval(timer);timer=null;return;}
  try{
   const ready=await Editor.Message.request('asset-db','query-ready');
   if(ready){clearInterval(timer);timer=null;await openArena();}
  }catch(error){if(attempt===120)console.warn('[tingyu-tools] open Arena from the Extensions menu',error.message);}
 },1000);
};
exports.unload=function(){if(timer)clearInterval(timer);timer=null;};
