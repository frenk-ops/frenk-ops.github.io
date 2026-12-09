(function(A){
"use strict";
(function install(A,m,defaults,runtime,ImageCtor){
 const own=(o,k)=>Object.prototype.hasOwnProperty.call(o||{},k);
 const safe=(p)=>typeof p==="string"&&/^(?:assets\/formula-art\/(?:ART-\d{6}\/(?:small|medium|large)\.webp|placeholders\/(?:pyrax|umiria|vailis|gaeron|nekiria)\.webp)|assets\/school-emblems\/ceremonial\/(?:pyrax|umiria|vailis|gaeron|nekiria)\/(?:medium|large)\.webp)$/.test(p);
 const url=x=>safe(x?.path)&&/^[a-f0-9]{64}$/.test(x.sha256)?x.path+"?v="+x.sha256.slice(0,12):null;
 A.resolveSigianCeremonialArtwork=(school,tier="medium")=>own(m.ceremonial,school)
  ?url(m.ceremonial[school].variants?.[tier]):null;
 A.resolveSigianFormulaArtwork=function(card,context="hand"){
  if(!own(runtime,card?.id))return null;
  const canonical=runtime[card.id],id=own(defaults,canonical)?defaults[canonical]:null;
  const entry=id&&own(m.artworks,id)?m.artworks[id]:null;
  const tier=context==="sigianFull"||context==="cast"?"large":context==="enemyBook"?"small":"medium";
  const placeholder=own(m.placeholders,card.school)?url(m.placeholders[card.school]):null;
  return {id:entry?id:null,primary:url(entry?.variants?.[tier]),medium:url(entry?.variants?.medium),placeholder,tier};
 };
 const loader=(function makeLoader(fetcher,makeURL,now,decode){
 const records=new Map();let queue=Promise.resolve(),blockedUntil=0;
 const allowed=src=>typeof src==="string"&&/\?v=[a-f0-9]{12}$/.test(src)&&safe(src.split("?")[0]);
 function load(src){
  if(!allowed(src))return Promise.resolve(null);
  let r=records.get(src);
  if(r?.url)return Promise.resolve(r.url);
  if(r?.pending)return r.pending;
  if(now()<blockedUntil||r?.permanent||r?.attempts>=2||now()<(r?.retryAt||0))return Promise.resolve(null);
  if(!r){r={attempts:0,status:"queued"};records.set(src,r);}
  const job=async()=>{
   if(now()<blockedUntil){r.status="rate-limit-deferred";return null;}
   r.attempts++;r.status="loading";
   try{
    const response=await fetcher(src,{cache:"default",credentials:"same-origin",redirect:"error"});
    r.http=response.status;
    if(!response.ok){
     r.status="http-"+response.status;
     if(response.status===429||response.status===503){
      const h=response.headers.get("Retry-After");const seconds=h&&/^\d+$/.test(h)?Number(h)*1000:h?Math.max(0,Date.parse(h)-now()):0;
      blockedUntil=Math.max(blockedUntil,now()+Math.max(60000,Number.isFinite(seconds)?seconds:0));
     }
     r.permanent=response.status===404||response.status===410||response.status===403;
     r.retryAt=now()+30000;return null;
    }
    const blob=await response.blob();
    if(blob.type!=="image/webp"||blob.size>409600){r.status="invalid-image";r.permanent=true;return null;}
    const url=makeURL(blob);
    if(!(await decode(url))){r.status="decode-failed";r.permanent=true;return null;}
    r.url=url;r.status="loaded";return url;
   }catch(e){r.status="network-error";r.retryAt=now()+30000;return null;}
  };
  r.pending=queue.then(job).finally(()=>{r.pending=null;});
  queue=r.pending.catch(()=>{});return r.pending;
 }
 return {load,diagnostics:()=>({blockedUntil,assets:Array.from(records,([src,r])=>({src,status:r.status,http:r.http??null,attempts:r.attempts,retryAt:r.retryAt??null}))})};
})(window.fetch.bind(window),blob=>URL.createObjectURL(blob),()=>Date.now(),src=>new Promise(resolve=>{const img=new ImageCtor();img.onload=()=>resolve(true);img.onerror=()=>{URL.revokeObjectURL(src);resolve(false);};img.src=src;}));
 A.loadSigianFormulaArtwork=loader.load;
 A.getSigianArtworkDiagnostics=loader.diagnostics;

})(A,A.SIGIAN_ART_PRESENTATION.manifest,A.SIGIAN_ART_PRESENTATION.defaults,A.SIGIAN_ART_PRESENTATION.runtime,window.Image);
})(window.Arcane=window.Arcane||{});
