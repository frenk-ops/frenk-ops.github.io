/* SIGIAN school presentation: approved identities, UI emblems and semantic labels.
 * Engine IDs, elemental mechanics and serialized data are deliberately unchanged.
 * Legacy i18n and icon entry points delegate to this UI registry in SIGIAN DEV.
 */
(function(A) {
  "use strict";
  // Fixed presentation slots. Never derive UI order from engine iteration, selected school or power.
  const activeSlots = Object.freeze(["fire","air","nature","water","death"]);
  const entries = [
    ["fire","Pyrax","pyrax","pyrax","#ffab69","Fuoco","Fire","della Trasformazione","Transformation"],
    ["water","Umiria","umiria","umiria","#7fd9f5","Acqua","Water","del Flusso","Flow"],
    ["air","Vailis","vailis","vailis","#d1bafa","Aria","Air","del Movimento","Movement"],
    ["nature","Gaeron","gaeron","gairon","#b9df88","Terra","Earth","della Fermezza","Steadfastness"],
    ["death","Nekiria","nekiria","nekiria","#91dfd7","Morte","Death","del Passaggio","Passage"]
  ].map(([id,name,slug,chronicleKey,color,itElement,enElement,itResonance,enResonance])=>Object.freeze({
    id,name,slug,color,chronicleKey,
    uiEmblem:"assets/school-emblems/ui-icon-light/"+slug+".svg",
    ceremonialEmblem:"assets/school-emblems/ceremonial/"+slug+"/medium.webp",
    element:Object.freeze({it:itElement,en:enElement}),
    resonance:Object.freeze({it:"Risonanza "+itResonance,en:enResonance+" Resonance"}),
    traditionKey:"chronicles.school."+chronicleKey+".subtitle"
  }));
  const byAlias=new Map();
  entries.forEach(entry=>[entry.id,entry.slug,entry.chronicleKey,"school-"+entry.slug,"school-"+entry.chronicleKey].forEach(alias=>byAlias.set(alias,entry)));
  byAlias.set("earth",byAlias.get("nature"));
  const get=id=>byAlias.get(String(id??"").trim().toLowerCase())||null;
  const name=id=>get(id)?.name??String(id??"");
  const order=Object.freeze(activeSlots.map(id=>get(id).id));
  const rank=id=>{const i=order.indexOf(get(id)?.id);return i<0?Number.MAX_SAFE_INTEGER:i;};
  const sort=(items,key=value=>typeof value==="string"?value:value?.id)=>[...items].sort((a,b)=>rank(key(a))-rank(key(b)));
  const list=Object.freeze(order.map(id=>get(id)));
  const language=lang=>lang==="en"?"en":"it";
  const element=(id,lang)=>get(id)?.element[language(lang)]??String(id??"");
  const resonance=(id,lang)=>get(id)?.resonance[language(lang)]??String(id??"");
  const tradition=(id,lang)=>{const entry=get(id);return entry?(A.i18n?.t?.(entry.traditionKey,{},language(lang))||entry.name):"";};
  const emblem=(id,variant="ui")=>{const entry=get(id);return entry?(variant==="ceremonial"?entry.ceremonialEmblem:entry.uiEmblem):"";};
  const escape=value=>String(value??"").replace(/[&<>'"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;","'":"&#39;",'"':"&quot;"})[c]);
  function iconMarkup(id,className="school-icon-svg") {
    const entry=get(id), cls=escape(className);
    if(!entry) return '<span class="'+cls+' school-icon-fallback" aria-hidden="true">✦</span>';
    return '<img class="'+cls+' school-icon-'+entry.id+' sigian-school-emblem" alt="" aria-hidden="true" draggable="false" src="'+entry.uiEmblem+'">';
  }
  function translation(key,lang) {
    const match=/^(schools|elements|resonances)\.([a-z]+)$/.exec(String(key));
    if(match&&get(match[2])) return match[1]==="schools"?name(match[2]):match[1]==="elements"?element(match[2],lang):resonance(match[2],lang);
    const title=/^chronicles\.school\.([a-z]+)\.title$/.exec(String(key));
    if(title&&get(title[1])) return name(title[1]);
    return undefined;
  }
  A.SigianSchoolUI=Object.freeze({list,order,activeSlots,rank,sort,get,name,element,resonance,tradition,emblem,iconMarkup,translation});
  // Compatibility adapter for UI callers of the old elemental glyph helper.
  A.schoolIconMarkup=iconMarkup;
  if(typeof document!=="undefined"&&document.documentElement?.style) {
    for(const entry of entries) document.documentElement.style.setProperty("--sigian-ui-school-"+entry.id,entry.color);
    document.documentElement.style.setProperty("--sigian-ui-school-earth",get("earth").color);
  }
})(window.Arcane=window.Arcane||{});
