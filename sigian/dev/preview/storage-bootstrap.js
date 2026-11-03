(function () {
  'use strict';
  const source=document.currentScript;
  const webPreview=source?.dataset.sigianHybrid20WebPreview==='v1'
    &&document.body.classList.contains('hybrid20-web-preview-profile')
    &&/^https?:$/.test(location.protocol);
  const localPreview=new URLSearchParams(location.search).get('firstFiveDev')==='1'
    &&['127.0.0.1','localhost','[::1]'].includes(location.hostname)
    &&!document.body.classList.contains('pages-static-profile');
  if(!/^https?:$/.test(location.protocol)||(!localPreview&&!webPreview))return;
  // Browser API boundary only: all existing SIGIAN stores still run unchanged.
  // Start EMPTY; never hydrate an ordinary profile, token or saved duel into the lab.
  function ephemeralStorage(){
    const values=new Map(),api=Object.create(null);
    const methods={getItem:k=>values.get(String(k))??null,setItem:(k,v)=>{values.set(String(k),String(v));},removeItem:k=>{values.delete(String(k));},clear:()=>values.clear(),key:i=>[...values.keys()][Number(i)]??null};
    for(const [name,value]of Object.entries(methods))Object.defineProperty(api,name,{value,configurable:true});
    Object.defineProperty(api,'length',{get:()=>values.size,configurable:true});
    return new Proxy(api,{get:(t,k)=>Reflect.has(t,k)?Reflect.get(t,k):values.get(String(k)),set:(t,k,v)=>{values.set(String(k),String(v));return true;},deleteProperty:(t,k)=>{values.delete(String(k));return true;},ownKeys:()=>[...values.keys()],getOwnPropertyDescriptor:(t,k)=>values.has(String(k))?{value:values.get(String(k)),writable:true,enumerable:true,configurable:true}:Reflect.getOwnPropertyDescriptor(t,k)});
  }
  try{
    Object.defineProperty(window,'localStorage',{value:ephemeralStorage(),configurable:false});
    Object.defineProperty(window,'sessionStorage',{value:ephemeralStorage(),configurable:false});
    document.documentElement.dataset.sigianFirstFiveStorage='ephemeral-v1';
    if(webPreview)document.documentElement.dataset.sigianHybrid20WebPreview='v1';
    console.info('FIRST5: empty in-memory browser storage installed before application bootstrap');
  }catch(error){console.error('FIRST5 storage isolation failed; application lab bootstrap must remain blocked',error);}
})();
