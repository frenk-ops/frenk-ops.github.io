(function(A){
 'use strict';
 const webPreview=document.documentElement.dataset.sigianHybrid20WebPreview==='v1'
  &&document.body.classList.contains('hybrid20-web-preview-profile')
  &&document.documentElement.dataset.sigianFirstFiveStorage==='ephemeral-v1';
 const localPreview=['127.0.0.1','localhost','[::1]'].includes(location.hostname)
  &&new URLSearchParams(location.search).get('firstFiveDev')==='1'
  &&!document.body.classList.contains('pages-static-profile');
 if(!/^https?:$/.test(location.protocol)||(!localPreview&&!webPreview))return;
 A.mountFirstFiveDevelopment=async function(bridge){
  const query=new URLSearchParams(location.search);
  const sigian20=!webPreview&&query.get('sigian20')==='1';
  const hybrid=webPreview||(!sigian20&&query.get('hybrid20')==='1');
  const fullDeck=hybrid||sigian20;
  let data;
  if(webPreview){data=window.__SIGIAN_HYBRID20_WEB_BUNDLE__;if(!data||data.profile!=='hybrid20-web-dev-v1')throw Error('Build HYBRID20 DEV non valida');}
  else{const endpoint=sigian20?'sigian20':hybrid?'hybrid20':'first-five';const response=await fetch('/__sigian_dev__/'+endpoint+'.json',{cache:'no-store'});if(!response.ok)throw Error('Server DEV non abilitato');data=await response.json();}
  const {manifest,binding}=data;
  const matchup=webPreview&&Boolean(data.decks);
  let readability=null;if(fullDeck){if(!A.createHybrid20Readability&&!webPreview)await new Promise((resolve,reject)=>{const script=document.createElement('script');script.src='/__sigian_dev__/hybrid20-readability.js';script.onload=resolve;script.onerror=reject;document.head.append(script);});if(!A.createHybrid20Readability)throw Error('Readability DEV non disponibile');readability=A.createHybrid20Readability();}
  const compiledCards=manifest.definitions.map(d=>A.normalizeCard(A.materializeLegacyCardFromFormula(A.compileFormulaRecipe(d.recipe,{set:'sigian-experimental-local',validation:{allowReservedSigils:true,allowExperimentalLocal:true}}))));
  const cards=hybrid?[...compiledCards.filter(c=>data.hybrid.newIds.includes(c.id)),...data.legacyCards.map(c=>A.normalizeCard(c))]:sigian20?compiledCards.filter(c=>data.handIds.includes(c.id)):compiledCards;
  const profile=A.getSigianExecutableGrimorio65Profile(),handle=A.registerSigianExperimentalManifest(manifest);
  const token=matchup?null:hybrid?A.createSigianHybridGameplayContext(handle,profile,data.hybrid):A.createSigianGameplayContext(handle,profile);
  const options={experimentalContext:token,gameplayProfile:profile};
  const order=data.slots||['P01','U01','V06','N08','U08'],hand=hybrid?data.handIds.map(id=>cards.find(c=>c.id===id)):order.map(s=>cards.find(c=>c.id===binding.formulas[s].id));let context=null;const storageKeys=['sigian.profile.v1','sigian.tournament.v1','sigian.activeLocalDuel.v1','sigian.inventory.quantities.v1','sigian.inventory.formulaInstances.v1','sigian.inventory.componentInstances.v1','sigian.grimoires.v2'];const storageBefore=Object.fromEntries(storageKeys.map(k=>[k,localStorage.getItem(k)]));
  const panel=document.createElement('details');panel.open=true;panel.id='firstFiveDevPanel';panel.className='panel';
  panel.innerHTML='<summary><strong>SVILUPPO LOCALE · prime cinque · v2 · nessuna Formula READY</strong></summary><div class="first-five-controls"><p>Sessione DEV effimera: nessun inventario, ranked, account, multiplayer, Forgia o progresso persistente.</p><label>Seed <input id="firstFiveSeed" value="first-five-headless-normal"></label><label>IA giocatore <select id="firstFivePlayerAi"><option value="chooseAiMove">Normale</option><option value="chooseRecoveredAstralMove">Recovered</option></select></label><label>IA avversario <select id="firstFiveEnemyAi"><option value="chooseRecoveredAstralMove">Recovered</option><option value="chooseAiMove">Normale</option></select></label><label>Scenario <select id="firstFiveScenario"><option value="">Partita: loadout cinque Formule</option></select></label><button id="firstFiveStart">Avvia sessione DEV</button><label>Formula <select id="firstFiveFormula"></select></label><button id="firstFivePlay">Gioca Formula</button><button id="firstFiveAiTurn">Mossa IA giocatore</button><button id="firstFiveObserve">Osserva IA · limite120 turni</button><button id="firstFiveStop">Ferma dopo il turno corrente</button><button id="firstFiveReject">Verifica ID non ammesso</button><button id="firstFiveExport">Scarica replay e verifica snapshot</button><output id="firstFiveStatus" aria-live="polite"></output><textarea id="firstFiveReceipt" readonly rows="2" aria-label="Ricevuta della sessione"></textarea></div>';
  panel.style.cssText='position:fixed;z-index:100000;top:0;left:0;right:0;max-height:42vh;overflow:auto;padding:8px;background:#172237;color:#fff';const style=document.createElement('style');style.textContent='body.first-five-dev-active .duel-pause-note,body.first-five-dev-active #normalDuelPauseActions{display:none!important}body.first-five-dev-active.ui-classic #gameView #battlePanel{top:42px!important;height:calc(100dvh - 42px)!important;min-height:0!important;max-height:calc(100dvh - 42px)!important}body.first-five-dev-active.ui-classic #gameView #battlePanel>.classic-duel-frame{height:100%!important;min-height:0!important;max-height:100%!important}#firstFiveDevPanel>summary{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:12px;line-height:20px}.first-five-controls{display:flex;flex-wrap:wrap;gap:8px;align-items:center}body.first-five-dev-active #playerHand .game-card .name{display:block!important;position:absolute;bottom:12px;left:2px;right:2px;font-size:10px!important;color:white;background:#172237}.first-five-dev-active #firstFiveDevPanel input,.first-five-dev-active #firstFiveDevPanel select{max-width:100%}';document.head.appendChild(style);document.body.classList.add('first-five-dev-active');
  panel.querySelector('textarea').style.width='100%';document.querySelector('#gameView').prepend(panel);
  if (fullDeck) {
    const compactLayout = window.matchMedia('(max-height: 480px)');
    const collapseCompactPanel = ({ matches }) => {
      if (matches) panel.open = false;
    };
    compactLayout.addEventListener('change', collapseCompactPanel);
    collapseCompactPanel(compactLayout);
    const banner = document.querySelector('.hybrid-web-dev-banner');
    const updateLayout = () => {
      const top = Math.ceil(banner?.getBoundingClientRect().height || 0);
      panel.style.top = top + 'px';
      document.body.style.setProperty('--hybrid-battle-top', Math.ceil(panel.getBoundingClientRect().bottom) + 'px');
    };
    const resize = new ResizeObserver(updateLayout);
    resize.observe(panel);
    if (banner) resize.observe(banner);
    updateLayout();
  }
  const $=s=>panel.querySelector(s);for(const [i,s]of data.scenarios.entries())$('#firstFiveScenario').add(new Option(s.label,String(i)));
  for(const slot of order){const d=manifest.definitions.find(x=>x.recipe.id===binding.formulas[slot].id);$('#firstFiveFormula').add(new Option((data.displayNames?.[d.recipe.id]||slot)+' · '+slot+' · '+d.localCost.amount+' '+d.recipe.school,d.recipe.id));}
  if(hybrid){panel.querySelector('summary strong').textContent='HYBRID20 DEV · 15 SIGIAN + 5 Astral · costi approvati';$('#firstFiveSeed').value=data.seed;$('#firstFiveSeed').readOnly=true;$('#firstFiveScenario').firstElementChild.textContent='HYBRID20 · mazzo fisso speculare';for(const c of data.legacyCards)$('#firstFiveFormula').add(new Option(c.name+' · '+c.cost+' '+c.school,c.id));}
  if(sigian20){panel.querySelector('summary strong').textContent='SIGIAN20 DEV · 20 Formule SIGIAN';$('#firstFiveSeed').value=data.seed;$('#firstFiveScenario').firstElementChild.textContent='SIGIAN20 · mazzo fisso speculare';}
  if(matchup){
    panel.querySelector('summary strong').textContent='SIGIAN DEV · scegli i due Grimori';
    $('#firstFiveScenario').parentElement.hidden=true;
    $('#firstFiveSeed').readOnly=false;
    for(const [id,title] of [['firstFivePlayerDeck','Grimorio giocatore'],['firstFiveEnemyDeck','Grimorio avversario']]){
      const label=document.createElement('label');
      label.textContent=title+' ';
      const select=document.createElement('select');
      select.id=id;
      for(const [value,name] of [['classic','Classico'],['hybrid20','HYBRID20'],['sigian20','SIGIAN20']]){
        select.add(new Option(name,value,false,value==='hybrid20'));
      }
      label.append(select);
      $('#firstFiveStart').before(label);
    }
  }
  const laneLabel=document.createElement('label');laneLabel.textContent='Corsia creatura ';const lane=document.createElement('select');lane.id='firstFiveLane';lane.setAttribute('aria-label','Corsia creatura');lane.add(new Option('Scegli sul campo',''));for(let i=0;i<5;i++)lane.add(new Option(String(i+1),String(i)));laneLabel.append(lane);$('#firstFivePlay').before(laneLabel);
  const status=message=>{$('#firstFiveStatus').textContent=message;panel.dataset.busy=String(Boolean(bridge.isBusy()));};
  const action=(id,fn)=>$(id).addEventListener('click',async()=>{if(panel.dataset.working==='true')return;try{panel.dataset.working='true';await fn();status(bridge.state()?.snapshot.state.gameOver?'Partita terminata':'Sessione locale: '+(bridge.state()?.snapshot.state.phase||'da avviare'));}catch(e){status('FAIL: '+e.message);panel.dataset.error=e.stack||e.message;}finally{panel.dataset.working='false';}});
  action('#firstFiveStart',async()=>{const p=$('#firstFivePlayerAi').value,e=$('#firstFiveEnemyAi').value,seed=$('#firstFiveSeed').value.trim();if(!seed)throw Error('Seed richiesto');
   context={cards,options,seed,readability,displayNames:data.displayNames,uiIds:Object.fromEntries(Object.entries(binding.formulas).map(([id,d])=>[d.id,id])),descriptions:data.descriptions,label:hybrid?'HYBRID20 · 15 SIGIAN + 5 Astral':'first-five-dev v2',costs:Object.fromEntries(manifest.definitions.map(d=>[d.recipe.id,d.localCost.amount])),recipes:Object.fromEntries(manifest.definitions.map(d=>[d.recipe.id,d.recipe])),hands:{player:hand,enemy:hand},commands:[],decisions:[],selectors:{player:p,enemy:e},initialSnapshot:$('#firstFiveScenario').value===''?null:data.scenarios[Number($('#firstFiveScenario').value)].snapshot,
    choose(g,side){const before=A.stableStringify(g.snapshot()),legal=g.legalMoves(side),move=A[this.selectors[side]](g,side,'advanced',seed);if(before!==A.stableStringify(g.snapshot()))throw Error('IA ha mutato stato');if(!legal.some(x=>A.stableStringify(A.canonicalAstralMove(x))===A.stableStringify(A.canonicalAstralMove(move))))throw Error('Mossa IA non legale');this.decisions.push({side,legal,move});return move;},
    record(command,result,snapshot){this.commands.push({command,result,snapshot});}};
   if(sigian20)context.label='SIGIAN20 · 20 Formule SIGIAN';
   if(matchup){
    Object.assign(context,A.prepareSigianDevMatchup(data,compiledCards,handle,$('#firstFivePlayerDeck').value,$('#firstFiveEnemyDeck').value,seed));
    const select=$('#firstFiveFormula');
    select.replaceChildren();
    for(const card of context.hands.player){
      const name=data.displayNames[card.id];
      const slot=name?' · '+card.id.split(':').at(-1).toUpperCase():'';
      select.add(new Option((name||card.name)+slot+' · '+(context.costs[card.id]??card.cost)+' '+card.school,card.id));
      if(name)context.uiIds[card.id]=card.id.split(':').at(-1).toUpperCase();
    }
    for(const card of context.hands.enemy){
      if(data.displayNames[card.id])context.uiIds[card.id]=card.id.split(':').at(-1).toUpperCase();
    }
   }
   await bridge.start(context);panel.dataset.started='true';delete panel.dataset.error;
  });
  action('#firstFivePlay',()=>bridge.play($('#firstFiveFormula').value,$('#firstFiveLane').value===''?null:Number($('#firstFiveLane').value)));action('#firstFiveAiTurn',()=>bridge.playerAi());
  action('#firstFiveObserve',async()=>{if(!context)throw Error('Avviare la sessione');context.observing=true;context.observerStartCommands=context.commands.length;try{while(context.observing&&!bridge.state().snapshot.state.gameOver&&context.commands.filter(x=>x.command.type===A.MULTIPLAYER_COMMANDS.FINISH_ATTACK&&x.result.ok).length<120){await bridge.playerAi();const turns=context.commands.filter(x=>x.command.type===A.MULTIPLAYER_COMMANDS.FINISH_ATTACK&&x.result.ok).length;if(turns%20===0){context.observerStatus='RUNNING_CHECKPOINT';await exportReceipt();}}}finally{context.observing=false;}context.observerStatus=bridge.state().snapshot.state.gameOver?'TERMINAL':context.commands.filter(x=>x.command.type===A.MULTIPLAYER_COMMANDS.FINISH_ATTACK&&x.result.ok).length>=120?'INCOMPLETE_TURN_LIMIT':'STOPPED_BY_USER';await exportReceipt();});
  $('#firstFiveStop').addEventListener('click',()=>{if(context)context.observing=false;});
  action('#firstFiveReject',()=>{const before=A.stableStringify(bridge.state().snapshot),r=bridge.rejectUnknown();if(r.ok||before!==A.stableStringify(bridge.state().snapshot))throw Error('Comando illegale non rifiutato senza mutazioni');});
  async function exportReceipt(){const result=bridge.export();if(result.checksum!==result.replayChecksum||A.stableStringify(result.snapshot)!==A.stableStringify(result.clone)||A.stableStringify(result.snapshot)!==A.stableStringify(result.restored))throw Error('Snapshot/replay divergenti');const receipt={scope:'REAL_CANONICAL_UI_DEV_ONLY',sources:data.sources,url:location.href,userAgent:navigator.userAgent,viewport:{width:innerWidth,height:innerHeight},storageUnchanged:storageKeys.every(k=>localStorage.getItem(k)===storageBefore[k]),manifestId:manifest.id,manifestVersion:manifest.version,definitionVersions:binding.formulas,selectors:context.selectors,observerStatus:context.observerStatus||null,initial:context.initial,commands:context.commands,decisions:context.decisions,...result};$('#firstFiveReceipt').value=JSON.stringify({checksum:result.checksum,replayChecksum:result.replayChecksum,commands:context.commands.length,gameOver:result.snapshot.state.gameOver,storageUnchanged:receipt.storageUnchanged});panel.dataset.checksum=result.checksum;panel.dataset.exported='true';if(webPreview){const bytes=JSON.stringify(receipt,null,2),url=URL.createObjectURL(new Blob([bytes],{type:'application/json'})),link=document.createElement('a');link.href=url;link.download='sigian-hybrid20-replay-'+result.checksum.slice(0,12)+'.json';document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),0);panel.dataset.receipt=link.download;return;}const saved=await fetch('/__sigian_dev__/receipt',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(receipt)});if(!saved.ok)throw Error('Ricevuta non salvata');panel.dataset.receipt=(await saved.json()).saved;}
  action('#firstFiveExport',exportReceipt);
  setInterval(()=>{const busy=Boolean(bridge.isBusy());panel.dataset.busy=String(busy);for(const id of ['#firstFiveAiTurn','#firstFivePlay','#firstFiveReject','#firstFiveExport','#firstFiveStart','#firstFiveObserve'])$(id).disabled=busy||Boolean(context?.observing);},200);bridge.show();status('DEV ONLY pronto: avviare una sessione.');panel.dataset.ready='true';
 };
})(window.Arcane);
