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
  /* UI-DUEL-02: the school emblem is a fallback even when its image loads. */
  body.hybrid20-readable .unit:has(> .hybrid-unit-label) .unit-art > small { display:none!important }
  body.hybrid20-readable .unit:has(.unit-art .art-media.has-image:is([data-art-state="development-artwork-loaded"],:not([data-art-state],.first-five-dev-art,.art-error,.art-placeholder))) > .hybrid-unit-label {
    display:none!important;
  }
  @media(max-width:820px){body.hybrid20-readable .hybrid-unit-label{gap:3px;padding:4px;border-left-width:3px}body.hybrid20-readable .hybrid-unit-label .hybrid-name{font-size:11px}body.hybrid20-readable .hybrid-id{font-size:9px}body.hybrid20-readable .hybrid-school{font-size:9px}}
  `;document.head.append(style);
  const schools={fire:'Pyrax · Fuoco',water:'Umiria · Acqua',air:'Vailis · Aria',nature:'Gaeron · Terra',death:'Nekiria · Morte'},colors={fire:'#f5a269',water:'#6cceff',air:'#c6b4ff',nature:'#a3da8a',death:'#ddafe7'};
  // UI-DUEL-01: renderInspectPanel already updates the shared footer.
  function inspect() {}
  function decorate(cell,info){let label=cell.querySelector('.hybrid-unit-label');if(!label){label=document.createElement('span');label.className='hybrid-unit-label';cell.append(label);}label.dataset.origin=info.origin;label.style.setProperty('--hybrid-school',colors[info.school]);label.replaceChildren();const identity=document.createElement('span');identity.className='hybrid-identity';const origin=document.createElement('span');origin.className='hybrid-origin';origin.textContent=info.origin;const id=document.createElement('span');id.className='hybrid-id';id.textContent=info.id;identity.append(origin,id);const name=document.createElement('strong');name.className='hybrid-name';name.textContent=info.name;const school=document.createElement('span');school.className='hybrid-school';school.textContent=schools[info.school];label.append(identity,name,school);cell.setAttribute('aria-label',info.name+' · '+info.id+' · '+info.origin+' · '+schools[info.school]+' · ATT '+info.attack+' · Vita '+info.health);cell.removeAttribute('title');}
  return {inspect,decorate};
 };
})(window.Arcane);
