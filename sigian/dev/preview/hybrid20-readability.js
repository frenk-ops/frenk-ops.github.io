(function(A){
 'use strict';
 A.createHybrid20Readability=function(){
  document.body.classList.add('hybrid20-readable');
  const style=document.createElement('style');style.textContent=`
  body.hybrid20-readable.first-five-dev-active.ui-classic #gameView #battlePanel:not(.hidden) {
    position:fixed!important;
    inset-inline:0!important;
    bottom:auto!important;
    top:var(--hybrid-battle-top,42px)!important;
    height:calc(100dvh - var(--hybrid-battle-top,42px) - env(safe-area-inset-bottom))!important;
    max-height:calc(100dvh - var(--hybrid-battle-top,42px) - env(safe-area-inset-bottom))!important;
  }
  body.hybrid20-readable #battlePanel .classic-duel-body {
    overflow-y:auto!important;
    touch-action:pan-y;
  }
  @media(max-width:820px) {
    body.hybrid20-readable #playerHand.hand-showcase.classic-hand-grid[data-card-count] {
      --hand-overlap:0px;
      --mobile-card-size:clamp(54px, 17vw, 94px);
      gap:3px!important;
      justify-content:safe center!important;
      overflow-x:auto!important;
      touch-action:pan-x;
    }
    body.hybrid20-readable #playerHand .game-card { transform:none!important;touch-action:pan-x }
  }
  body.hybrid20-readable .hybrid-unit-label{position:absolute!important;inset:0 0 25px!important;z-index:12;display:flex;flex-direction:column;justify-content:center;gap:5px;padding:7px;background:linear-gradient(145deg,#102e40f5,#091622eb);color:#f7fcff;text-align:center;pointer-events:none;border-left:4px solid var(--hybrid-school,#76d5dd);box-sizing:border-box}
  body.hybrid20-readable .unit>.summoning-sickness-badge,body.hybrid20-readable .unit>.control-state-badge,body.hybrid20-readable .unit>.multi-target-badge{z-index:24!important}
  body.hybrid20-readable .hybrid-unit-label[data-origin="ASTRAL"]{background:linear-gradient(145deg,#41341cf2,#17180feb);color:#fff5d6}
  body.hybrid20-readable .hybrid-unit-label .hybrid-name{font:700 13px/1.15 Georgia,serif;white-space:normal!important;overflow-wrap:anywhere;display:block!important;margin:0;color:inherit!important;text-shadow:none}
  body.hybrid20-readable .hybrid-unit-label .hybrid-identity{display:flex;flex-wrap:wrap;justify-content:center;gap:3px;font:700 10px/1.15 system-ui;color:inherit}
  body.hybrid20-readable .hybrid-origin{border:1px solid currentColor;border-radius:3px;padding:1px 3px;font:700 9px/1.15 system-ui;letter-spacing:.04em}
  body.hybrid20-readable .hybrid-id{font:600 10px/1.15 ui-monospace,monospace;overflow-wrap:anywhere}
  body.hybrid20-readable .hybrid-school{font:600 10px/1.15 system-ui;color:inherit}
  body.hybrid20-readable #playerHand .game-card .name{white-space:normal!important;text-overflow:clip!important;overflow:visible!important;line-height:1.12!important;bottom:2px!important;padding:4px;font-size:11px!important;top:auto!important;height:auto!important;max-height:none!important;z-index:30!important}
  #hybridCardDetail{position:fixed;z-index:100002;right:12px;bottom:12px;width:330px;max-width:calc(100vw - 24px);max-height:65dvh;overflow:auto;box-sizing:border-box;padding:16px;background:#102233;color:#f7fcff;border:2px solid #80ced7;border-radius:10px;box-shadow:0 8px 30px #000b;font:14px/1.45 system-ui}
  #hybridCardDetail[hidden]{display:none!important}#hybridCardDetail h2{font:700 21px/1.15 Georgia,serif;white-space:normal;overflow-wrap:anywhere;margin:12px 30px 12px 0;color:#fff}#hybridCardDetail button{float:right;min-width:36px;min-height:36px;background:#203e52;color:white;border:1px solid #80ced7;border-radius:5px;font-size:18px}#hybridCardDetail dl{display:grid;grid-template-columns:auto 1fr;gap:5px 12px;margin:12px 0}#hybridCardDetail dt{color:#bad5e2}#hybridCardDetail dd{margin:0;overflow-wrap:anywhere}#hybridCardDetail p{white-space:normal;margin:12px 0 0}
  @media(max-width:820px){body.hybrid20-readable .hybrid-unit-label{gap:3px;padding:4px;border-left-width:3px}body.hybrid20-readable .hybrid-unit-label .hybrid-name{font-size:11px}body.hybrid20-readable .hybrid-id{font-size:9px}body.hybrid20-readable .hybrid-school{font-size:9px}#hybridCardDetail{right:8px;bottom:8px;max-width:calc(100vw - 16px);width:374px;max-height:67dvh;padding:12px}}
  `;document.head.append(style);
  const sheet=document.createElement('aside');sheet.id='hybridCardDetail';sheet.hidden=true;sheet.setAttribute('role','region');sheet.setAttribute('aria-label','Dettaglio carta HYBRID20');
  const close=document.createElement('button');close.type='button';close.textContent='×';close.setAttribute('aria-label','Chiudi dettaglio carta');close.onclick=()=>{sheet.hidden=true;};
  const badge=document.createElement('span');badge.className='hybrid-origin';const title=document.createElement('h2'),details=document.createElement('dl'),text=document.createElement('p');text.dataset.hybridEffect='true';sheet.append(close,badge,title,details,text);document.body.append(sheet);
  const schools={fire:'Pyrax · Fuoco',water:'Umiria · Acqua',air:'Vailis · Aria',nature:'Gaeron · Terra',death:'Nekiria · Morte'},colors={fire:'#f5a269',water:'#6cceff',air:'#c6b4ff',nature:'#a3da8a',death:'#ddafe7'};
  function inspect(info){title.textContent=info.name;badge.textContent=info.origin;details.replaceChildren();for(const [label,value]of [['ID',info.id],['Scuola',schools[info.school]],['Costo',info.cost],['ATT base',info.printedAttack??'—'],['Vita massima',info.maxHealth??'—']]){const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=label;dd.textContent=String(value);details.append(dt,dd);}text.textContent=info.effect;sheet.hidden=false;}
  function decorate(cell,info){let label=cell.querySelector('.hybrid-unit-label');if(!label){label=document.createElement('span');label.className='hybrid-unit-label';cell.append(label);}label.dataset.origin=info.origin;label.style.setProperty('--hybrid-school',colors[info.school]);label.replaceChildren();const identity=document.createElement('span');identity.className='hybrid-identity';const origin=document.createElement('span');origin.className='hybrid-origin';origin.textContent=info.origin;const id=document.createElement('span');id.className='hybrid-id';id.textContent=info.id;identity.append(origin,id);const name=document.createElement('strong');name.className='hybrid-name';name.textContent=info.name;const school=document.createElement('span');school.className='hybrid-school';school.textContent=schools[info.school];label.append(identity,name,school);cell.setAttribute('aria-label',info.name+' · '+info.id+' · '+info.origin+' · '+schools[info.school]+' · ATT '+info.attack+' · Vita '+info.health);cell.title=info.name+' · '+info.id;}
  return {inspect,decorate};
 };
})(window.Arcane);
