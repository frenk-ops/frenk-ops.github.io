(function (A) {
  "use strict";

  const CURRENT_STATE_VERSION = 2;
  const EVENT_CONTRACT_VERSION = 1;
  const turnEndCheckpoints = new WeakSet();

  function validateControlStates(states) {
    if (!states || typeof states !== "object" || Array.isArray(states)) return false;
    const entries = Object.entries(states);
    if (!entries.length || entries.some(([kind]) => !["silence", "neutralization"].includes(kind))) return false;
    return entries.every(([kind, status]) => {
      if (!status || typeof status !== "object" || Array.isArray(status) || typeof status.permanent !== "boolean") return false;
      if (status.permanent) return kind === "silence" && Object.keys(status).length === 1;
      if (Object.keys(status).some(key => !["permanent", "remainingOwnerTurns", "countingTurn"].includes(key))
        || ![1, 2].includes(status.remainingOwnerTurns)) return false;
      const clock = status.countingTurn;
      return clock === undefined || (clock && Object.keys(clock).length === 2
        && ["player", "enemy"].includes(clock.side) && Number.isSafeInteger(clock.turn) && clock.turn >= 0);
    });
  }
  const RUNTIME_COMPONENT_SCHEMA_VERSION = 1;
  const RUNTIME_COMPONENT_LIMIT = 3;

  // Optional/lazy: legacy snapshots and checksums remain byte-for-byte unchanged.
  // Entries are pinned declarations, not executable code or active stat bonuses.
  function validateRuntimeComponents(value, instanceId) {
    const record = item => item && typeof item === "object" && !Array.isArray(item);
    const text = item => typeof item === "string" && item.trim().length > 0;
    const json = item => item === null || typeof item === "string" || typeof item === "boolean"
      || (typeof item === "number" && Number.isFinite(item))
      || (Array.isArray(item) && item.every(json))
      || (record(item) && Object.values(item).every(json));
    if (!record(value) || ![RUNTIME_COMPONENT_SCHEMA_VERSION, 2].includes(value.schemaVersion)
      || !Number.isSafeInteger(value.nextOrdinal) || value.nextOrdinal < 1
      || Object.keys(value).some(key => !["schemaVersion", "nextOrdinal", "appliedSigils", "imposedConstraints"].includes(key))) return false;
    const ordinals = new Set();
    return ["appliedSigils", "imposedConstraints"].every(key => Array.isArray(value[key])
      && value[key].length <= RUNTIME_COMPONENT_LIMIT && value[key].every(entry => {
        if (!record(entry) || !Number.isSafeInteger(entry.ordinal) || entry.ordinal < 1
          || entry.ordinal >= value.nextOrdinal || ordinals.has(entry.ordinal)
          || !text(entry.definitionId) || !Number.isSafeInteger(entry.definitionVersion) || entry.definitionVersion < 1
          || !record(entry.component) || !json(entry.component)
          || (key === "appliedSigils" ? entry.component.sigilId : entry.component.definitionId) !== entry.definitionId
          || !record(entry.source) || !text(entry.source.cardId) || !text(entry.source.instanceId)
          || Object.keys(entry.source).some(name => !["cardId", "instanceId"].includes(name))
          || !A.SCHOOLS.some(school => school.id === entry.school)
          || !["pending", "active"].includes(entry.execution)
          || Object.keys(entry).some(name => !["ordinal", "definitionId", "definitionVersion", "school", "component", "source", "execution", "compiled"].includes(name))) return false;
        if (entry.execution === "active") {
          if (value.schemaVersion !== 2 || key !== "appliedSigils" || !record(entry.compiled) || !json(entry.compiled)
            || entry.compiled.id !== `runtime:${instanceId}:${entry.ordinal}`
            || typeof A.validateSigianRuntimeExecutable !== "function" || !A.validateSigianRuntimeExecutable(entry)) return false;
        } else if (entry.compiled !== undefined) return false;
        ordinals.add(entry.ordinal);
        return true;
      }));
  }

  const EVENT_CATEGORIES = Object.freeze({
    cardPlayed: "card", summon: "summon", spell: "spell", pass: "turn",
    laneAttack: "damage", directAttack: "damage", heroDamage: "damage", creatureDamage: "damage",
    astralHeroDamage: "damage", astralCreatureDamage: "damage", heroHeal: "heal", astralHealHero: "heal",
    astralUnitHeal: "heal", astralVampireHeal: "heal", statChange: "stat", powerChange: "power",
    astralPowerChange: "power", astralPowerReduction: "power", astralPowerGrowth: "power",
    astralDeathKeeper: "power", astralDeath: "death", astralPhoenixRebirth: "resurrection"
  });

  function normalizeEngineEvent(event) {
    if (!event || typeof event !== "object") return event;
    const normalized = { schemaVersion: EVENT_CONTRACT_VERSION, ...event };
    normalized.category = normalized.category || EVENT_CATEGORIES[normalized.type] || "effect";
    if (!normalized.targetKind) {
      if (["heroDamage", "astralHeroDamage", "heroHeal", "astralHealHero", "directAttack"].includes(normalized.type)) normalized.targetKind = "hero";
      else if (["creatureDamage", "astralCreatureDamage", "astralUnitHeal", "laneAttack", "astralDeath", "astralPhoenixRebirth"].includes(normalized.type)) normalized.targetKind = "creature";
      else if (["powerChange", "astralPowerChange", "astralPowerReduction", "astralPowerGrowth", "astralDeathKeeper"].includes(normalized.type)) normalized.targetKind = "power";
    }
    if (!normalized.targetSide && normalized.side && ["damage", "heal", "death", "resurrection"].includes(normalized.category)) normalized.targetSide = normalized.side;
    return normalized;
  }

  function normalizeEngineEvents(events) {
    return (events || []).map(normalizeEngineEvent);
  }

  function snapshotError(message) {
    throw new Error(`Snapshot non valido: ${message}`);
  }

  function migrateSnapshotState(rawState, rules) {
    const state = A.deepClone(rawState);
    const sourceVersion = state.version === undefined ? 1 : Number(state.version);
    if (!Number.isInteger(sourceVersion) || sourceVersion < 1) snapshotError("versione assente o non riconosciuta");
    if (sourceVersion > CURRENT_STATE_VERSION) snapshotError(`versione futura ${sourceVersion}`);

    if (sourceVersion < 2) {
      const enemyPhase = [A.PHASES.ENEMY_THINK, A.PHASES.ENEMY_PLAY, A.PHASES.ENEMY_ATTACK].includes(state.phase);
      state.activeSide = state.activeSide === "enemy" || enemyPhase ? "enemy" : "player";
      const round = Math.max(1, Math.trunc(Number(state.round || 1)));
      state.turnCounters = state.turnCounters || {
        player: round,
        enemy: Math.max(0, round - (state.activeSide === "player" ? 1 : 0))
      };
      ["player", "enemy"].forEach(side => {
        const fighter = state[side];
        if (!fighter || typeof fighter !== "object") return;
        fighter.maxHp = Number.isFinite(Number(fighter.maxHp)) ? Number(fighter.maxHp) : Number(rules.startingHp);
        fighter.revealedCards = Array.isArray(fighter.revealedCards) ? fighter.revealedCards : [];
        fighter.flags = {
          cardPlayedThisTurn: false,
          arcaneReserveUsed: false,
          battleInstinctUsed: false,
          ...(fighter.flags || {})
        };
        if (Array.isArray(fighter.board)) fighter.board.forEach(unit => {
          if (unit && !Array.isArray(unit.astralPowerModifiers)) unit.astralPowerModifiers = [];
        });
      });
    }
    state.version = CURRENT_STATE_VERSION;
    return state;
  }

  function validateSnapshotState(state, rules, signedHp = false) {
    if (!state || typeof state !== "object" || Array.isArray(state)) snapshotError("stato mancante");
    if (state.version !== CURRENT_STATE_VERSION) snapshotError(`versione ${state.version}`);
    if (!Object.values(A.PHASES).includes(state.phase)) snapshotError(`fase sconosciuta ${state.phase}`);
    if (!Number.isInteger(state.round) || state.round < 1) snapshotError("round non valido");
    if (!["player", "enemy"].includes(state.activeSide)) snapshotError("lato attivo non valido");
    if (!Number.isInteger(state.attackCursor) || state.attackCursor < 0 || state.attackCursor > rules.boardSize) snapshotError("cursore di attacco non valido");
    if (!state.turnCounters || !["player", "enemy"].every(side => Number.isInteger(state.turnCounters[side]) && state.turnCounters[side] >= 0)) snapshotError("contatori turno non validi");
    if (state.movementAttackLedger !== undefined) {
      const ledger = state.movementAttackLedger;
      if (!ledger || !["player", "enemy"].includes(ledger.side)
        || !Array.isArray(ledger.instanceIds) || ledger.instanceIds.some(id => typeof id !== "string" || !id)
        || new Set(ledger.instanceIds).size !== ledger.instanceIds.length
        || state.phase !== sideAttackPhase(ledger.side)) snapshotError("registro attacchi Movimento non valido");
    }
    if (![null, "player", "enemy", "draw"].includes(state.winner ?? null)) snapshotError("vincitore non valido");
    if (typeof state.gameOver !== "boolean") snapshotError("indicatore fine partita non valido");
    if (state.gameOver && (state.phase !== A.PHASES.GAME_OVER || !state.winner)) snapshotError("fine partita incoerente");

    ["player", "enemy"].forEach(side => {
      const fighter = state[side];
      if (!fighter || typeof fighter !== "object" || Array.isArray(fighter)) snapshotError(`combattente ${side} mancante`);
      if (!Number.isFinite(fighter.hp) || (!signedHp && fighter.hp < 0)) snapshotError(`vita ${side} non valida`);
      if (!Number.isFinite(fighter.maxHp) || fighter.maxHp < 1) snapshotError(`vita iniziale ${side} non valida`);
      if (!Array.isArray(fighter.hand)) snapshotError(`mano ${side} non valida`);
      if (!Array.isArray(fighter.board) || fighter.board.length !== rules.boardSize) snapshotError(`campo ${side} non valido`);
      if (!fighter.power || !fighter.powerGain) snapshotError(`poteri ${side} mancanti`);
      A.SCHOOLS.forEach(school => {
        const power = fighter.power[school.id];
        const gain = fighter.powerGain[school.id];
        if (!Number.isFinite(power) || power < 0 || power > rules.maxPower) snapshotError(`potere ${side}/${school.id} non valido`);
        if (!Number.isFinite(gain)) snapshotError(`crescita ${side}/${school.id} non valida`);
      });
      if (!fighter.flags || typeof fighter.flags !== "object") snapshotError(`flag ${side} mancanti`);
      if (!Array.isArray(fighter.revealedCards)) snapshotError(`carte rivelate ${side} non valide`);
      fighter.board.forEach((unit, slot) => {
        if (!unit) return;
        if (typeof unit.id !== "string" || !unit.id) snapshotError(`creatura ${side}/${slot} senza id`);
        if (!Number.isFinite(unit.currentHealth) || unit.currentHealth <= 0) snapshotError(`vita creatura ${side}/${slot} non valida`);
        if (!Number.isFinite(unit.health) || unit.health <= 0) snapshotError(`vita massima creatura ${side}/${slot} non valida`);
        if (unit.summoningClockOffset !== undefined && !Number.isSafeInteger(unit.summoningClockOffset)) snapshotError(`clock evocazione ${side}/${slot} non valido`);
        if (unit.sigianControlStates !== undefined && !validateControlStates(unit.sigianControlStates)) snapshotError(`stati controllo ${side}/${slot} non validi`);
        if (unit.sigianRuntimeComponents !== undefined && !validateRuntimeComponents(unit.sigianRuntimeComponents, unit.instanceId)) {
          snapshotError(`componenti runtime creatura ${side}/${slot} non validi`);
        }
      });
    });
    if (state.pendingCardId !== null && state.pendingCardId !== undefined) {
      if (typeof state.pendingCardId !== "string" || !state.player.hand.some(card => card.id === state.pendingCardId)) snapshotError("carta selezionata non valida");
    }
    return state;
  }

  function restoreSnapshot(snapshot, options = {}) {
    if (!snapshot || typeof snapshot !== "object" || Array.isArray(snapshot)) snapshotError("contenuto mancante");
    if (snapshot.sigianExperimental !== undefined || options.experimentalContext) {
      if (typeof A.validateSigianExperimentalSnapshot !== "function") snapshotError("contesto sperimentale non disponibile");
      A.validateSigianExperimentalSnapshot(snapshot, options.experimentalContext);
    }
    if ((snapshot.sigianGameplay !== undefined || options.gameplayProfile !== undefined)
      && typeof A.validateSigianGameplaySnapshot !== "function") snapshotError("gameplay-profile-runtime-unavailable");
    A.validateSigianGameplaySnapshot?.(snapshot, options);
    const rawRules = snapshot.rules && typeof snapshot.rules === "object" ? snapshot.rules : {};
    const rules = { ...A.DEFAULT_RULESET, ...A.deepClone(rawRules) };
    if (!Number.isInteger(rules.boardSize) || rules.boardSize < 1 || rules.boardSize > 20) snapshotError("dimensione campo non valida");
    if (!Number.isFinite(rules.maxPower) || rules.maxPower < 1) snapshotError("limite potere non valido");
    const rawState = snapshot.state || snapshot;
    // Validate before JSON cloning can erase non-finite numbers/functions.
    ["player", "enemy"].forEach(side => {
      if (!Array.isArray(rawState?.[side]?.board)) return;
      rawState[side].board.forEach((unit, slot) => {
        if (unit?.sigianControlStates !== undefined && !validateControlStates(unit.sigianControlStates)) snapshotError(`stati controllo ${side}/${slot} non validi`);
        if (unit?.sigianRuntimeComponents !== undefined && !validateRuntimeComponents(unit.sigianRuntimeComponents, unit.instanceId)) {
          snapshotError(`componenti runtime creatura ${side}/${slot} non validi`);
        }
      });
    });
    const state = validateSnapshotState(migrateSnapshotState(rawState, rules), rules, options.gameplayProfile?.implementation === "r2-r3");
    A.validateSigianResolutionState?.(state, options.gameplayProfile, options.experimentalContext);
    A.validateSigianExperimentalEngine?.({ state, rules, cards: [] }, options.experimentalContext);
    return { rules, state, ...(snapshot.sigianGameplay !== undefined ? { sigianGameplay: A.deepClone(snapshot.sigianGameplay) } : {}), ...(options.experimentalContext
      ? { sigianExperimental: A.deepClone(snapshot.sigianExperimental) } : {}) };
  }

  function makePower(rules) {
    const power = {};
    const powerGain = {};
    A.SCHOOLS.forEach(school => {
      power[school.id] = rules.initialPower;
      powerGain[school.id] = rules.basePowerGain;
    });
    return { power, powerGain };
  }

  function makeFighter(hand, talent, passives, rules, initialPowers, astralAbilityIds, allCards, side) {
    const resources = makePower(rules);
    if (initialPowers) {
      A.SCHOOLS.forEach(school => {
        if (Number.isFinite(Number(initialPowers[school.id]))) resources.power[school.id] = Number(initialPowers[school.id]);
      });
    }
    const fighter = {
      hp: rules.startingHp,
      maxHp: rules.startingHp,
      hand: hand.map(A.deepClone),
      board: Array(rules.boardSize).fill(null),
      power: resources.power,
      powerGain: resources.powerGain,
      talent,
      passives: [...(passives || [])],
      revealedCards: [],
      flags: {
        cardPlayedThisTurn: false,
        arcaneReserveUsed: false,
        battleInstinctUsed: false
      }
    };
    A.applyGameStartPassives(fighter);
    if (rules.id === A.ASTRAL_ORIGINAL_RULESET?.id && typeof A.applyAstralAbilityFighterSetup === "function") {
      A.applyAstralAbilityFighterSetup(fighter, astralAbilityIds || [], allCards || hand, side);
    }
    return fighter;
  }

  function sideAttackPhase(side) {
    return side === "player" ? A.PHASES.PLAYER_ATTACK : A.PHASES.ENEMY_ATTACK;
  }

  function sidePlayPhase(side) {
    return side === "player" ? A.PHASES.PLAYER_SELECT : A.PHASES.ENEMY_PLAY;
  }

  class GameEngine {
    constructor(options) {
      if (options?.gameplayProfile !== undefined && typeof A.validateSigianGameplaySelection !== "function") throw new Error("SIGIAN experimental: gameplay-profile-runtime-unavailable");
      A.validateSigianGameplaySelection?.(options?.gameplayProfile, options?.experimentalContext);
      if (options?.experimentalContext && (!Array.isArray(options.cards)
        || !Array.isArray(options.hands?.player) || !Array.isArray(options.hands?.enemy))) {
        throw new Error("SIGIAN experimental: explicit-local-cards-and-hands-required");
      }
      const rules = { ...A.DEFAULT_RULESET, ...(options?.rules || {}) };
      const cards = (options?.cards || A.getCardSet("classic")).map(A.normalizeCard);
      const seed = String(options?.seed || `duel-${Date.now()}`);
      const requestedPlayerTalent = options?.playerTalent || "fire";
      const spellbookDistribution = ["arcane", "free", "mirror"].includes(options?.spellbookDistribution || options?.distributionMode)
        ? (options.spellbookDistribution || options.distributionMode)
        : "arcane";
      const useRecoveredAstralSpellbook = rules.id === A.ASTRAL_ORIGINAL_RULESET?.id && typeof A.generateRecoveredAstralHands === "function";
      const astralLeagueStage = typeof A.normalizeAstralLeagueStage === "function"
        ? A.normalizeAstralLeagueStage(options?.astralLeague || options?.astralLeagueStage || "starting")
        : 1;
      const playerSpecialization = useRecoveredAstralSpellbook && typeof A.normalizeAstralSpecialization === "function"
        ? A.normalizeAstralSpecialization(options?.playerSpecialization, requestedPlayerTalent)
        : options?.playerSpecialization;
      const enemySpecialization = useRecoveredAstralSpellbook && typeof A.normalizeAstralSpecialization === "function"
        ? A.normalizeAstralSpecialization(options?.enemySpecialization, options?.enemyTalent || "water")
        : options?.enemySpecialization;
      const playerSpecializationRecord = useRecoveredAstralSpellbook && typeof A.getAstralSpecialization === "function"
        ? A.getAstralSpecialization(playerSpecialization, requestedPlayerTalent)
        : null;
      const enemySpecializationRecord = useRecoveredAstralSpellbook && typeof A.getAstralSpecialization === "function"
        ? A.getAstralSpecialization(enemySpecialization, options?.enemyTalent || "water")
        : null;
      const playerTalent = playerSpecializationRecord?.talent || requestedPlayerTalent;
      const shouldAutoPlayerAbilities = useRecoveredAstralSpellbook && (!options?.hands || Boolean(options?.playerSpecialization));
      const shouldAutoEnemyAbilities = useRecoveredAstralSpellbook && (!options?.hands || Boolean(options?.enemySpecialization));
      const resolvedPlayerAstralAbilities = options?.playerAstralAbilities ?? (shouldAutoPlayerAbilities && typeof A.getAstralAbilityLoadout === "function"
        ? A.getAstralAbilityLoadout(playerSpecialization, astralLeagueStage, playerTalent)
        : []);
      const resolvedEnemyAstralAbilities = options?.enemyAstralAbilities ?? (shouldAutoEnemyAbilities && typeof A.getAstralAbilityLoadout === "function"
        ? A.getAstralAbilityLoadout(enemySpecialization, astralLeagueStage, options?.enemyTalent || enemySpecializationRecord?.talent)
        : []);
      const handResult = options?.hands || (useRecoveredAstralSpellbook
        ? A.generateRecoveredAstralHands(cards, {
            seed,
            mode: options?.astralMode || "duel",
            distributionMode: spellbookDistribution,
            enemyDifficulty: options?.aiDifficulty || "advanced",
            playerTalent,
            enemyTalent: options?.enemyTalent || enemySpecializationRecord?.talent,
            playerSpecialization,
            enemySpecialization,
            playerGuaranteedFormulaId: options?.playerGuaranteedFormulaId,
            enemyGuaranteedFormulaId: options?.enemyGuaranteedFormulaId,
            playerAbilities: resolvedPlayerAstralAbilities,
            enemyAbilities: resolvedEnemyAstralAbilities,
            playerInitialPowers: options?.playerInitialPowers,
            enemyInitialPowers: options?.enemyInitialPowers
          })
        : A.generateHands(cards, {
            rules,
            seed,
            playerTalent,
            enemyTalent: options?.enemyTalent
          }));
      const enemyTalent = options?.enemyTalent || handResult.enemyTalent || "water";

      this.cards = cards;
      this.rules = rules;
      this.state = {
        version: CURRENT_STATE_VERSION,
        rulesetId: rules.id,
        spellbookDistribution,
        seed,
        round: 1,
        turnCounters: { player: 1, enemy: 0 },
        phase: A.PHASES.PLAYER_SELECT,
        activeSide: "player",
        pendingCardId: null,
        attackCursor: 0,
        winner: null,
        gameOver: false,
        player: makeFighter(handResult.player, playerTalent, options?.playerPassives, rules, handResult.playerPowers, resolvedPlayerAstralAbilities, cards, "player"),
        enemy: makeFighter(handResult.enemy, enemyTalent, options?.enemyPassives, rules, handResult.enemyPowers, resolvedEnemyAstralAbilities, cards, "enemy"),
        astralLeagueStage,
        playerSpecialization,
        enemySpecialization,
        log: [`Duello iniziato con seed ${seed}.`],
        generationDiagnostics: handResult.diagnostics || []
      };
      if (options?.experimentalContext) {
        if (typeof A.installSigianExperimentalContext !== "function") throw new Error("SIGIAN experimental: runtime-unavailable");
        A.installSigianExperimentalContext(this, options.experimentalContext, options.gameplayProfile);
      } else A.validateSigianExperimentalEngine?.(this, null);
      A.installSigianGameplayProfile?.(this, options?.gameplayProfile);
    }

    static fromSnapshot(snapshot, cards, options = {}) {
      const restored = restoreSnapshot(snapshot, options);
      const engine = Object.create(GameEngine.prototype);
      engine.rules = restored.rules;
      engine.cards = (cards || []).map(A.normalizeCard);
      engine.state = restored.state;
      if (options.experimentalContext) A.installSigianExperimentalContext(engine, options.experimentalContext, options.gameplayProfile);
      else A.validateSigianExperimentalEngine?.(engine, null);
      A.installSigianGameplayProfile?.(engine, options.gameplayProfile);
      return engine;
    }

    snapshot() {
      A.assertSigianResolutionQuiescent?.(this);
      const handle = A.getSigianExperimentalContext?.(this);
      A.validateSigianExperimentalEngine?.(this, handle);
      const profile = A.getSigianGameplayProfile?.(this);
      A.validateSigianResolutionState?.(this.state, profile, handle);
      return { ...(profile ? { sigianGameplay: profile } : {}), rules: A.deepClone(this.rules), state: A.deepClone(this.state),
        ...(handle ? { sigianExperimental: A.getSigianExperimentalManifestReference(handle) } : {}) };
    }

    clone() {
      const handle = A.getSigianExperimentalContext?.(this);
      const cloned = GameEngine.fromSnapshot(this.snapshot(), this.cards, { experimentalContext: handle, gameplayProfile: A.getSigianGameplayProfile?.(this) });
      // Local sandbox overrides stay local, but must follow canonical AI clones.
      for (const formula of Object.values(this.__sigianFormulaOverrides || {})) A.setSigianFormulaOverride(cloned, formula);
      return cloned;
    }

    getState() {
      return this.state;
    }

    getFighter(side) {
      if (!['player', 'enemy'].includes(side)) throw new Error(`Lato non valido: ${side}`);
      return this.state[side];
    }

    getOpponentSide(side) {
      return side === "player" ? "enemy" : "player";
    }

    ensureTurnCounters() {
      if (!this.state.turnCounters) {
        const round = Math.max(1, Number(this.state.round || 1));
        const activeSide = this.state.activeSide === "enemy" ? "enemy" : "player";
        this.state.turnCounters = {
          player: round,
          enemy: Math.max(0, round - (activeSide === "player" ? 1 : 0))
        };
      }
      return this.state.turnCounters;
    }

    getOwnerTurnCount(side) {
      const counters = this.ensureTurnCounters();
      return Number(counters[side] || 0);
    }

    beginSideTurn(side) {
      A.assertSigianGameplayExecution?.(this);
      const counters = this.ensureTurnCounters();
      counters[side] = Number(counters[side] || 0) + 1;
      this.state.activeSide = side;
      this.getFighter(side).board.forEach(unit => {
        for (const status of Object.values(unit?.sigianControlStates || {})) {
          if (!status.permanent) status.countingTurn = { side, turn: counters[side] };
        }
      });
      return counters[side];
    }

    canTargetSigianControlState(targetRef, kind) {
      if (!targetRef || !["player", "enemy"].includes(targetRef.side)
        || !Number.isInteger(targetRef.slot) || targetRef.slot < 0 || targetRef.slot >= this.rules.boardSize
        || !["silence", "neutralization"].includes(kind)) return false;
      const unit = this.getFighter(targetRef.side).board[targetRef.slot];
      return Boolean(unit && unit.currentHealth > 0 && unit.instanceId === targetRef.instanceId && !unit.sigianControlStates?.[kind]);
    }

    applySigianControlState(targetRef, kind, options = {}) {
      A.assertSigianGameplayExecution?.(this);
      if (!targetRef || !["player", "enemy"].includes(targetRef.side)
        || !Number.isInteger(targetRef.slot) || targetRef.slot < 0 || targetRef.slot >= this.rules.boardSize
        || !["silence", "neutralization"].includes(kind)
        || !options || typeof options !== "object" || Array.isArray(options)
        || Object.keys(options).some(key => !["permanent", "applicationMode"].includes(key))
        || (options.applicationMode !== undefined && !["targeted", "untargeted"].includes(options.applicationMode))
        || (options.permanent !== undefined && typeof options.permanent !== "boolean")
        || (kind === "neutralization" && options.permanent)) return { ok: false, reason: "control-state-invalid-input" };
      const unit = this.getFighter(targetRef.side).board[targetRef.slot];
      if (!unit || unit.currentHealth <= 0 || unit.instanceId !== targetRef.instanceId) return { ok: false, reason: "control-state-invalid-reference" };
      // An existing state cannot be targeted again. Untargeted effects skip
      // that instance without refreshing, stacking or upgrading its state.
      if (!this.canTargetSigianControlState(targetRef, kind)) {
        return options.applicationMode === "untargeted"
          ? { ok: true, changed: false, ignored: true, reason: "control-state-already-active" }
          : { ok: false, changed: false, reason: "control-state-already-active" };
      }
      const status = options.permanent ? { permanent: true } : { permanent: false, remainingOwnerTurns: 2 };
      unit.sigianControlStates = { ...unit.sigianControlStates, [kind]: status };
      return { ok: true, changed: true, event: { type: "controlStateApplied", targetSide: targetRef.side,
        targetKind: "creature", targetInstanceId: unit.instanceId, kind, permanent: status.permanent } };
    }

    applySigianSilence(actingSide, targetRef, options = {}) {
      A.assertSigianGameplayExecution?.(this);
      if (!["player", "enemy"].includes(actingSide)) return { ok: false, reason: "control-state-invalid-input" };
      const permanent = this.getFighter(actingSide).power.water > this.getFighter(this.getOpponentSide(actingSide)).power.water;
      return this.applySigianControlState(targetRef, "silence", { ...options, permanent });
    }

    applySigianNeutralization(targetRef, options = {}) {
      A.assertSigianGameplayExecution?.(this);
      return this.applySigianControlState(targetRef, "neutralization", options);
    }

    completeSigianControlStateTurn(side, events = []) {
      A.assertSigianGameplayExecution?.(this);
      this.getFighter(side).board.forEach(unit => {
        if (!unit?.sigianControlStates) return;
        for (const [kind, status] of Object.entries(unit.sigianControlStates)) {
          if (status.permanent || status.countingTurn?.side !== side
            || status.countingTurn.turn !== this.getOwnerTurnCount(side)) continue;
          delete status.countingTurn;
          status.remainingOwnerTurns -= 1;
          if (status.remainingOwnerTurns === 0) {
            delete unit.sigianControlStates[kind];
            events.push({ type: "controlStateExpired", targetSide: side, targetKind: "creature", targetInstanceId: unit.instanceId, kind });
          }
        }
        if (Object.keys(unit.sigianControlStates).length === 0) delete unit.sigianControlStates;
      });
      return events;
    }

    canUnitDefend(unit) {
      return Boolean(unit && unit.currentHealth > 0 && !unit.sigianControlStates?.neutralization);
    }

    getEffectivePowerGain(side, school) {
      let gain = this.getFighter(side).powerGain[school];
      for (const owner of ["player", "enemy"]) this.getFighter(owner).board.forEach(unit => {
        if (!unit?.sigianControlStates?.silence && !unit?.sigianControlStates?.neutralization) return;
        for (const modifier of unit.astralPowerModifiers || []) {
          if (modifier.targetSide === side && modifier.school === school) gain -= modifier.delta;
        }
      });
      return gain;
    }

    isUnitSummoningSick(unit, side = unit?.owner) {
      if (!unit || !side || !Number.isFinite(Number(unit.summonedOnOwnerTurn))) return false;
      const ownerClock = this.getOwnerTurnCount(side) + (unit.summoningClockOffset || 0);
      const newlySummoned = Number(unit.summonedOnOwnerTurn) >= ownerClock;
      if (!newlySummoned) return false;
      // Initiative bypasses sickness; it does not erase the summon timestamp.
      return !(typeof A.sigianHasInitiative === "function" && A.sigianHasInitiative(this, side, unit));
    }

    canUnitAttackNormally(side, unit) {
      return Boolean(unit && unit.currentHealth > 0 && !unit.sigianControlStates?.neutralization && !this.isUnitSummoningSick(unit, side));
    }

    getCard(side, cardId) {
      return this.getFighter(side).hand.find(card => card.id === cardId) || null;
    }

    addLog(text) {
      this.state.log.unshift(text);
      this.state.log = this.state.log.slice(0, 30);
    }

    effectiveCost(side, card) {
      A.assertSigianGameplayExecution?.(this);
      const handle = A.getSigianExperimentalContext?.(this);
      if (handle && !A.isSigianHybridLegacyCard?.(this, card)) {
        const execution = A.getSigianExperimentalExecution(this, card);
        if (!execution) throw new Error("SIGIAN experimental: experimental-local-policy-unconfigured");
        return execution.cost;
      }
      const fighter = this.getFighter(side);
      const talentDiscount = card.school === fighter.talent ? this.rules.talentDiscount : 0;
      const base = Math.max(this.rules.minimumCardCost, card.level - talentDiscount);
      return A.modifyCostByPassives(fighter, base);
    }

    getPlayability(side, card, slot = null) {
      A.assertSigianGameplayExecution?.(this);
      const handle = A.getSigianExperimentalContext?.(this);
      if (handle && !A.isSigianHybridLegacyCard?.(this, card)) {
        if (!A.getSigianExperimentalExecution(this, card)) return { ok: false, reason: "experimental-local-policy-unconfigured" };
      }
      const fighter = this.getFighter(side);
      if (this.state.gameOver) return { ok: false, reason: "La partita è terminata." };
      if (fighter.flags.cardPlayedThisTurn) return { ok: false, reason: "Hai già giocato una carta in questo turno." };
      if (side === "player" && ![A.PHASES.PLAYER_SELECT, A.PHASES.PLAYER_TARGET].includes(this.state.phase)) {
        return { ok: false, reason: "Non è il momento di giocare una carta." };
      }
      if (side === "enemy" && this.state.phase !== A.PHASES.ENEMY_PLAY) {
        return { ok: false, reason: "Non è il turno di gioco dell'avversario." };
      }
      const cost = this.effectiveCost(side, card);
      if ((fighter.power[card.school] || 0) < cost) {
        return { ok: false, reason: `Servono ${cost} punti ${card.school}; disponibili ${fighter.power[card.school] || 0}.` };
      }
      if (card.type === "creature") {
        if (!fighter.board.some(unit => unit === null)) return { ok: false, reason: "Il campo è pieno." };
        if (slot !== null && (slot < 0 || slot >= this.rules.boardSize || fighter.board[slot])) {
          return { ok: false, reason: "Lo slot selezionato non è disponibile." };
        }
      }
      const pairs = A.getSigianCastTargetChoices?.(this, side, card);
      if (pairs && !pairs.length) return { ok: false, reason: A.getSigianDeathCurseChoices?.(this, side, card) ? "Nessuna creatura nemica valida per Maledizione." : "Nessuna coppia di creature valida per lo Scambio." };
      return { ok: true, reason: "" };
    }

    canPlay(side, card, slot = null) {
      return this.getPlayability(side, card, slot).ok;
    }

    selectCard(cardId) {
      A.assertSigianGameplayExecution?.(this);
      if (this.state.phase !== A.PHASES.PLAYER_SELECT) {
        return { ok: false, reason: "Non puoi selezionare una carta adesso." };
      }
      const card = this.getCard("player", cardId);
      if (!card) return { ok: false, reason: "Carta non trovata." };

      let playable = false;
      if(card.type === "creature" ) {
        //Trova il primo slot vuoto
        let slot = 0;
        while (slot < this.rules.boardSize && this.getFighter("player").board[slot]) {
            slot++;
        }

        if (slot === this.rules.boardSize) {
            return { ok: false, reason: "Non puoi giocarla. Il campo è pieno." };
        }
        playable = this.getPlayability("player", card, slot);
      }else{
        playable = this.getPlayability("player", card);
      }
      
      if (!playable.ok) return playable;
      this.state.pendingCardId = cardId;
      this.state.phase = A.PHASES.PLAYER_TARGET;
      return { ok: true, card: A.deepClone(card), requiresSlot: card.type === "creature",
        ...(A.getSigianCastTargetChoices?.(this, "player", card) ? { requiresTargets: true } : {}) };
    }

    cancelSelection() {
      A.assertSigianGameplayExecution?.(this);
      if (this.state.phase !== A.PHASES.PLAYER_TARGET) return false;
      this.state.pendingCardId = null;
      this.state.phase = A.PHASES.PLAYER_SELECT;
      return true;
    }

    playSelected(slot = null, targets) {
      A.assertSigianGameplayExecution?.(this);
      if (this.state.phase !== A.PHASES.PLAYER_TARGET || !this.state.pendingCardId) {
        return { ok: false, reason: "Prima seleziona una carta." };
      }
      const cardId = this.state.pendingCardId;
      if (A.getSigianCastTargetChoices?.(this, "player", this.getCard("player", cardId)) == null) this.state.pendingCardId = null;
      return this.playMove("player", { type: "play", cardId, slot, ...(targets ? { targets } : {}) });
    }

    legalMoves(side) {
      A.assertSigianGameplayExecution?.(this);
      const fighter = this.getFighter(side);
      const moves = [];
      fighter.hand.forEach(card => {
        if (!this.canPlay(side, card)) return;
        if (card.type === "spell") {
          const pairs = A.getSigianCastTargetChoices?.(this, side, card);
          if (pairs) pairs.forEach(targets => moves.push({ type: "play", cardId: card.id, slot: null, targets }));
          else moves.push({ type: "play", cardId: card.id, slot: null });
        } else {
          fighter.board.forEach((unit, slot) => {
            if (!unit && this.canPlay(side, card, slot)) moves.push({ type: "play", cardId: card.id, slot });
          });
        }
      });
      moves.push({ type: "pass" });
      return moves;
    }

    playMove(side, move) {
      A.assertSigianGameplayExecution?.(this);
      if (move?.type === "pass") return this.pass(side);
      const card = this.getCard(side, move?.cardId);
      if (!card) return { ok: false, reason: "Carta non trovata." };
      const pairs = A.getSigianCastTargetChoices?.(this, side, card);
      const curses = A.getSigianDeathCurseChoices?.(this, side, card);
      if (curses) {
        const ref = Array.isArray(move.targets) && move.targets.length === 1 ? move.targets[0] : null;
        if (!ref || !curses.some(([choice]) =>
          choice.side === ref.side && choice.slot === ref.slot && choice.instanceId === ref.instanceId)) {
          return { ok:false, reason:"Seleziona una creatura nemica valida per Maledizione." };
        }
      } else if (pairs && !this.isValidSwapChoice(side, card, move.targets)) return { ok: false, reason: "Seleziona due creature valide per lo Scambio." };
      if (card.type === "creature") {
        const slot = move?.slot;
        if (!Number.isInteger(slot) || slot < 0 || slot >= this.rules.boardSize) {
          return { ok: false, reason: "Seleziona una casella libera sul campo per evocare la creatura." };
        }
        if (this.getFighter(side).board[slot]) {
          return { ok: false, reason: "La casella selezionata è già occupata." };
        }
      }
      const playable = this.getPlayability(side, card, move.slot ?? null);
      if (!playable.ok) {
        if (side === "player") this.state.phase = A.PHASES.PLAYER_SELECT;
        return playable;
      }

      const fighter = this.getFighter(side);
      const cost = this.effectiveCost(side, card);
      const experimental = A.getSigianExperimentalContext?.(this) ? A.getSigianExperimentalExecution(this, card) : null;
      const powerBeforeEffects = experimental ? A.deepClone({ player: this.state.player.power, enemy: this.state.enemy.power }) : null;
      const recoveredAstral = typeof A.isRecoveredAstralEngine === "function" && A.isRecoveredAstralEngine(this);
      fighter.flags.cardPlayedThisTurn = true;
      if (!experimental) A.markCostPassivesUsed(fighter);
      if (!fighter.revealedCards.includes(card.id)) fighter.revealedCards.push(card.id);

      // Nel binario originale gli effetti usano il potere pre-costo. Il costo viene
      // sottratto soltanto dopo la risoluzione del ramo della carta.
      if (!recoveredAstral && !pairs) fighter.power[card.school] -= cost;

      const events = [{ type: "cardPlayed", side, cardId: card.id, cardName: card.name, cost, school: card.school }];
      if (card.type === "creature") {
        const slot = Number(move.slot);
        const unit = {
          ...A.deepClone(card),
          currentHealth: card.health,
          owner: side,
          instanceId: `${side}-${this.state.round}-${slot}-${card.id}`,
          summonedOnOwnerTurn: this.getOwnerTurnCount(side),
          ...(recoveredAstral ? { astralPowerModifiers: [] } : {})
        };
        fighter.board[slot] = unit;
        const passiveEvent = A.applySummonPassives(fighter, unit);
        if (passiveEvent) events.push({ ...passiveEvent, side, slot });
        events.push({ type: "summon", side, slot, cardId: card.id, cardName: card.name });
        if (recoveredAstral && typeof A.resolveSigianCardEffect === "function") {
          A.resolveSigianCardEffect(this, side, unit, "onSummon", events);
        } else if (recoveredAstral && typeof A.astralOnSummon === "function") {
          A.astralOnSummon(this, side, unit, events);
        } else {
          events.push(...A.resolveEffects(this.state, side, card, "onSummon"));
        }
        this.addLog(`${side === "player" ? "Tu evochi" : "L'avversario evoca"} ${card.name}.`);
      } else {
        events.push({ type: "spell", side, cardId: card.id, cardName: card.name });
        if (recoveredAstral && typeof A.resolveSigianCardEffect === "function") {
          A.resolveSigianCardEffect(this, side, card, "onPlay", events, { targets: move.targets });
        } else if (!recoveredAstral && pairs && typeof A.resolveSigianCardEffect === "function") {
          A.resolveSigianCardEffect(this, side, card, "onPlay", events, { targets: move.targets });
        } else if (recoveredAstral && typeof A.astralOnSpell === "function") {
          A.astralOnSpell(this, side, card, events);
        } else {
          events.push(...A.resolveEffects(this.state, side, card, "onPlay"));
        }
        this.addLog(`${side === "player" ? "Tu lanci" : "L'avversario lancia"} ${card.name}.`);
      }

      const powerBeforePayment = experimental ? A.deepClone({ player: this.state.player.power, enemy: this.state.enemy.power }) : null;
      if (recoveredAstral || pairs) fighter.power[card.school] = Math.max(0, fighter.power[card.school] - cost);
      if (experimental) events.push({ type: "experimentalCastPayment", schemaVersion: 1,
        manifest: experimental.manifest, definitionVersion: experimental.definitionVersion,
        cardId: card.id, side, school: card.school, cost, approvalRef: experimental.approvalRef,
        powerBeforeEffects, powerBeforePayment,
        powerAfterPayment: A.deepClone({ player: this.state.player.power, enemy: this.state.enemy.power }) });
      this.state.pendingCardId = null;
      this.state.attackCursor = 0;
      this.state.phase = sideAttackPhase(side);
      this.checkWinner();
      return { ok: true, events: normalizeEngineEvents(events), card: A.deepClone(card), phase: this.state.phase };
    }

    pass(side) {
      A.assertSigianGameplayExecution?.(this);
      const expected = sidePlayPhase(side);
      const allowedPlayer = side === "player" && [A.PHASES.PLAYER_SELECT, A.PHASES.PLAYER_TARGET].includes(this.state.phase);
      const allowedEnemy = side === "enemy" && this.state.phase === expected;
      if (!allowedPlayer && !allowedEnemy) return { ok: false, reason: "Non puoi passare adesso." };
      this.state.pendingCardId = null;
      this.state.attackCursor = 0;
      this.state.phase = sideAttackPhase(side);
      this.addLog(`${side === "player" ? "Tu passi" : "L'avversario passa"}.`);
      return { ok: true, events: normalizeEngineEvents([{ type: "pass", side }]), phase: this.state.phase };
    }

    isValidSwapChoice(side, card, targets) {
      if (!["player", "enemy"].includes(side) || !Array.isArray(targets) || targets.length !== 2 || targets.some(ref => !ref
        || !["player", "enemy"].includes(ref.side) || !Number.isInteger(ref.slot)
        || typeof ref.instanceId !== "string" || !ref.instanceId)) return false;
      const matches = (a, b) => a.side === b.side && a.slot === b.slot && a.instanceId === b.instanceId;
      return (A.getSigianSwapChoices?.(this, side, card) || []).some(pair =>
        matches(pair[0], targets[0]) && matches(pair[1], targets[1])
        || matches(pair[1], targets[0]) && matches(pair[0], targets[1]));
    }

    attachSigianRuntimeComponent(targetRef, descriptor, sourceRef) {
      A.assertSigianGameplayExecution?.(this);
      const resolve = ref => {
        if (!ref || !["player", "enemy"].includes(ref.side) || !Number.isInteger(ref.slot)
          || ref.slot < 0 || ref.slot >= this.rules.boardSize || typeof ref.instanceId !== "string") return null;
        const unit = this.getFighter(ref.side).board[ref.slot];
        return unit && unit.currentHealth > 0 && unit.instanceId === ref.instanceId ? unit : null;
      };
      const target = resolve(targetRef);
      const source = resolve(sourceRef);
      if (!target || !source) return { ok: false, changed: false, reason: "runtime-component-invalid-reference" };
      if (!["sigil", "constraint"].includes(descriptor?.kind)) return { ok: false, changed: false, reason: "runtime-component-invalid-kind" };
      const stored = target.sigianRuntimeComponents;
      if (stored !== undefined && !validateRuntimeComponents(stored, target.instanceId)) return { ok: false, changed: false, reason: "runtime-component-invalid-state" };
      const key = descriptor.kind === "sigil" ? "appliedSigils" : "imposedConstraints";
      // At capacity the entire operation is a no-op, including the identity counter.
      if ((stored?.[key]?.length || 0) >= RUNTIME_COMPONENT_LIMIT) return { ok: true, changed: false, reason: "runtime-component-capacity" };
      if (typeof A.prepareSigianRuntimeComponent !== "function") return { ok: false, changed: false, reason: "runtime-component-validator-unavailable" };
      const prepared = A.prepareSigianRuntimeComponent(target, descriptor);
      if (!prepared.ok) return { ok: false, changed: false, reason: prepared.reason };
      const state = stored || { schemaVersion: RUNTIME_COMPONENT_SCHEMA_VERSION, nextOrdinal: 1, appliedSigils: [], imposedConstraints: [] };
      if (state.nextOrdinal >= Number.MAX_SAFE_INTEGER) return { ok: false, changed: false, reason: "runtime-component-identity-exhausted" };
      const entry = { ordinal: state.nextOrdinal, ...prepared.entry,
        source: { cardId: source.id, instanceId: source.instanceId }, execution: "pending" };
      const next = { ...state, nextOrdinal: state.nextOrdinal + 1, [key]: [...state[key], entry] };
      if (!validateRuntimeComponents(next, target.instanceId)) return { ok: false, changed: false, reason: "runtime-component-invalid-entry" };
      target.sigianRuntimeComponents = next;
      return { ok: true, changed: true, entry: A.deepClone(entry), event: {
        type: "runtimeComponentAttached", targetKind: "creature", targetSide: targetRef.side,
        targetInstanceId: target.instanceId, kind: descriptor.kind, entry: A.deepClone(entry)
      } };
    }

    activateSigianRuntimeSigil(targetRef, ordinal) {
      A.assertSigianGameplayExecution?.(this);
      if (!targetRef || !["player", "enemy"].includes(targetRef.side) || !Number.isInteger(targetRef.slot)
        || !Number.isSafeInteger(ordinal)) return { ok: false, changed: false, reason: "runtime-activation-invalid-reference" };
      const unit = this.getFighter(targetRef.side).board[targetRef.slot];
      if (!unit || unit.currentHealth <= 0 || unit.instanceId !== targetRef.instanceId) return { ok: false, changed: false, reason: "runtime-activation-invalid-reference" };
      const state = unit.sigianRuntimeComponents;
      if (!state || !validateRuntimeComponents(state, unit.instanceId)) return { ok: false, changed: false, reason: "runtime-activation-invalid-state" };
      const entry = state.appliedSigils.find(item => item.ordinal === ordinal);
      if (!entry) return { ok: false, changed: false, reason: "runtime-activation-sigil-missing" };
      if (entry.execution === "active") return { ok: true, changed: false, reason: "runtime-activation-already-active" };
      const result = A.compileSigianRuntimeExecutable?.(unit, entry);
      if (!result?.ok) return { ok: false, changed: false, reason: result?.reason || "runtime-activation-unavailable" };
      const active = { ...entry, execution: "active", compiled: result.formula };
      const next = { ...state, schemaVersion: 2, appliedSigils: state.appliedSigils.map(item => item === entry ? active : item) };
      if (!validateRuntimeComponents(next, unit.instanceId)) return { ok: false, changed: false, reason: "runtime-activation-invalid-entry" };
      unit.sigianRuntimeComponents = next;
      return { ok: true, changed: true, event: { type: "runtimeComponentActivated", targetKind: "creature",
        targetSide: targetRef.side, targetInstanceId: unit.instanceId, ordinal, definitionId: entry.definitionId } };
    }

    swapCreatures(side, card, targets) {
      A.assertSigianGameplayExecution?.(this);
      if (!this.isValidSwapChoice(side, card, targets)) return { ok: false, reason: "Bersagli Scambio non validi." };
      const [first, second] = targets;
      const a = this.getFighter(first.side).board[first.slot];
      const b = this.getFighter(second.side).board[second.slot];
      const transfer = (unit, oldSide, newSide) => {
        if (oldSide === newSide) return;
        if (Number.isFinite(unit.summonedOnOwnerTurn)) {
          // Preserve the original timestamp. Rebase only its controller clock.
          const offset = (unit.summoningClockOffset || 0)
            + this.getOwnerTurnCount(oldSide) - this.getOwnerTurnCount(newSide);
          if (offset === 0) delete unit.summoningClockOffset;
          else unit.summoningClockOffset = offset;
        }
        (unit.astralPowerModifiers || []).forEach(modifier => {
          const oldTarget = modifier.targetSide;
          const newTarget = oldTarget === oldSide ? newSide : oldTarget === newSide ? oldSide : oldTarget;
          if (newTarget === oldTarget) return;
          this.getFighter(oldTarget).powerGain[modifier.school] -= modifier.delta;
          this.getFighter(newTarget).powerGain[modifier.school] += modifier.delta;
          modifier.targetSide = newTarget;
        });
        unit.owner = newSide;
      };
      transfer(a, first.side, second.side);
      transfer(b, second.side, first.side);
      this.getFighter(first.side).board[first.slot] = b;
      this.getFighter(second.side).board[second.slot] = a;
      return { ok: true, event: { type: "creaturesSwapped", sourceSide: side,
        first: A.deepClone(first), second: A.deepClone(second), controlTransferred: first.side !== second.side } };
    }

    getFullyFreeLanes() {
      return Array.from({ length: this.rules.boardSize }, (_, slot) => slot)
        .filter(slot => !this.state.player.board[slot] && !this.state.enemy.board[slot]);
    }

    moveUnitToFreeLane(side, fromSlot, toSlot) {
      A.assertSigianGameplayExecution?.(this);
      if (!["player", "enemy"].includes(side) || !Number.isInteger(fromSlot)
        || !Number.isInteger(toSlot) || fromSlot < 0 || fromSlot >= this.rules.boardSize
        || !this.getFullyFreeLanes().includes(toSlot)) return { ok: false, reason: "Corsia non libera." };
      const board = this.getFighter(side).board;
      const unit = board[fromSlot];
      if (!unit || unit.currentHealth <= 0 || !unit.instanceId) return { ok: false, reason: "Creatura assente." };
      board[toSlot] = unit;
      board[fromSlot] = null;
      return { ok: true, event: { type: "creatureMoved", side, fromSlot, toSlot, instanceId: unit.instanceId, cardId: unit.id } };
    }

    _resolveAttackAtSlot(side, slot, options = {}) {
      A.assertSigianGameplayExecution?.(this);
      const attacker = this.getFighter(side);
      const enemySide = this.getOpponentSide(side);
      const defender = this.getFighter(enemySide);
      const unit = attacker.board[slot];
      if (!unit || unit.currentHealth <= 0) return { ok: true, done: false, skipped: true };

      const forcedByEffect = options.forcedByEffect === true;
      if (unit.sigianControlStates?.neutralization) return { ok: true, done: false, skipped: true, reason: "neutralization", events: [] };
      if (!forcedByEffect && this.isUnitSummoningSick(unit, side)) {
        const event = { type: "summoningSicknessSkip", side, slot, cardId: unit.id, instanceId: unit.instanceId };
        return {
          ok: true,
          done: false,
          skipped: true,
          reason: "summoning_sickness",
          events: [A.isSigianGrimorio65Engine?.(this) ? normalizeEngineEvent(event) : event]
        };
      }

      const recoveredAstral = typeof A.isRecoveredAstralEngine === "function" && A.isRecoveredAstralEngine(this);
      if (recoveredAstral && typeof A.astralAttackUnit === "function") {
        const result = A.astralAttackUnit(this, side, slot, { forcedByEffect });
        if (result.skipped || !result.event) return { ok: true, done: false, skipped: true, events: normalizeEngineEvents(result.events) };
        this.addLog(result.multiTarget
          ? `${unit.name} colpisce tutti i nemici.`
          : `${unit.name} infligge ${result.event.damage} danni${result.event.type === "directAttack" ? " diretti" : ""}.`);
        return { ok: true, done: false, event: normalizeEngineEvent(result.event), events: normalizeEngineEvents(result.events) };
      }

      // Only the new capability is dispatched here: historical fallback semantics stay unchanged.
      const movementEvents = [];
      const formula = typeof A.getSigianFormulaFor === "function" ? A.getSigianFormulaFor(this, unit) : null;
      if (formula?.sigils?.some(sigil => sigil.effect === A.SIGIAN_EFFECTS.MOVE_FIRST_FREE_LANE)
        && typeof A.sigianBeforeUnitAttack === "function") A.sigianBeforeUnitAttack(this, side, slot, unit, movementEvents);
      slot = attacker.board.indexOf(unit);
      if (slot < 0 || unit.currentHealth <= 0) return { ok: true, done: false, skipped: true, events: normalizeEngineEvents(movementEvents) };
      const target = this.canUnitDefend(defender.board[slot]) ? defender.board[slot] : null;
      let event;

      if (target) {
        target.currentHealth -= unit.attack;
        const died = target.currentHealth <= 0;
        event = {
          type: "laneAttack",
          side,
          enemySide,
          slot,
          attackerId: unit.instanceId,
          attackerName: unit.name,
          targetId: target.instanceId,
          targetName: target.name,
          damage: unit.attack,
          targetHealth: Math.max(0, target.currentHealth),
          died,
          forcedByEffect
        };
        this.addLog(`${unit.name} infligge ${unit.attack} danni a ${target.name}.`);
        if (died) defender.board[slot] = null;
      } else {
        defender.hp = Math.max(0, defender.hp - unit.attack);
        event = {
          type: "directAttack",
          side,
          enemySide,
          slot,
          attackerId: unit.instanceId,
          attackerName: unit.name,
          damage: unit.attack,
          heroHealth: defender.hp,
          retaliation: null,
          forcedByEffect
        };
        this.addLog(`${unit.name} infligge ${unit.attack} danni diretti.`);

        if (unit.attack > 0 && defender.passives.includes("fire_aura")) {
          unit.currentHealth -= 2;
          const died = unit.currentHealth <= 0;
          event.retaliation = { amount: 2, died, health: Math.max(0, unit.currentHealth) };
          if (died) attacker.board[slot] = null;
        }
      }

      this.checkWinner();
      return { ok: true, done: false, event: normalizeEngineEvent(event), events: normalizeEngineEvents([...movementEvents, event]) };
    }

    attackNext(side) {
      A.assertSigianGameplayExecution?.(this);
      if (this.state.phase !== sideAttackPhase(side)) {
        return { ok: false, done: true, reason: "Fase di attacco non valida." };
      }
      const attacker = this.getFighter(side);

      const spent = this.state.movementAttackLedger?.side === side ? this.state.movementAttackLedger.instanceIds : [];
      while (this.state.attackCursor < this.rules.boardSize && (!attacker.board[this.state.attackCursor]
        || spent.includes(attacker.board[this.state.attackCursor].instanceId))) {
        this.state.attackCursor += 1;
      }
      if (this.state.attackCursor >= this.rules.boardSize) {
        return { ok: true, done: true };
      }

      const slot = this.state.attackCursor;
      this.state.attackCursor += 1;
      const unit = attacker.board[slot];
      const result = this._resolveAttackAtSlot(side, slot, { forcedByEffect: false });
      if (this.state.gameOver) delete this.state.movementAttackLedger;
      else if (result.events?.some(event => event.type === "creatureMoved" && event.instanceId === unit.instanceId)) {
        if (!this.state.movementAttackLedger) this.state.movementAttackLedger = { side, instanceIds: [] };
        if (!this.state.movementAttackLedger.instanceIds.includes(unit.instanceId)) this.state.movementAttackLedger.instanceIds.push(unit.instanceId);
      }
      return result;
    }

    attackUnitFromEffect(side, slot) {
      A.assertSigianGameplayExecution?.(this);
      const numericSlot = Number(slot);
      if (!Number.isInteger(numericSlot) || numericSlot < 0 || numericSlot >= this.rules.boardSize) {
        return { ok: false, done: true, reason: "Slot di attacco non valido." };
      }
      const result = this._resolveAttackAtSlot(side, numericSlot, { forcedByEffect: true });
      if (this.state.gameOver) delete this.state.movementAttackLedger;
      return result;
    }

    finishAttack(side) {
      A.assertSigianGameplayExecution?.(this);
      if (this.state.phase !== sideAttackPhase(side)) return { ok: false, reason: "L'attacco non è in corso." };
      delete this.state.movementAttackLedger;
      this.state.attackCursor = 0;
      if (this.state.gameOver) {
        this.state.phase = A.PHASES.GAME_OVER;
        return { ok: true, phase: this.state.phase };
      }

      const statusEvents = this.completeSigianControlStateTurn(side);
      if (A.isSigianGrimorio65Engine?.(this)) {
        A.sigianCleanupResolutionDeaths(this, statusEvents, side);
        turnEndCheckpoints.add(this);
        try { this.checkWinner(); } finally { turnEndCheckpoints.delete(this); }
        if (this.state.gameOver) return { ok: true, events: normalizeEngineEvents(statusEvents), phase: this.state.phase };
      }

      const recoveredAstral = typeof A.isRecoveredAstralEngine === "function" && A.isRecoveredAstralEngine(this);
      if (recoveredAstral && typeof A.astralGrowPowers === "function") {
        const nextSide = this.getOpponentSide(side);
        const events = [...statusEvents];
        A.astralGrowPowers(this, nextSide, events);
        this.beginSideTurn(nextSide);
        this.state.pendingCardId = null;
        if (side === "player") {
          this.state.phase = A.PHASES.ENEMY_THINK;
          this.addLog("I poteri dell'avversario aumentano.");
        } else {
          this.state.round += 1;
          this.state.phase = A.PHASES.PLAYER_SELECT;
          this.addLog(`Round ${this.state.round}: i tuoi poteri elementali aumentano.`);
        }
        return { ok: true, events: normalizeEngineEvents(events), phase: this.state.phase };
      }

      if (side === "player") {
        this.beginSideTurn("enemy");
        this.state.phase = A.PHASES.ENEMY_THINK;
      } else {
        this.state.phase = A.PHASES.ROUND_END;
        this.startNextRound();
      }
      return statusEvents.length ? { ok: true, events: normalizeEngineEvents(statusEvents), phase: this.state.phase }
        : { ok: true, phase: this.state.phase };
    }

    beginEnemyPlay() {
      A.assertSigianGameplayExecution?.(this);
      if (this.state.phase !== A.PHASES.ENEMY_THINK) return false;
      this.state.phase = A.PHASES.ENEMY_PLAY;
      return true;
    }

    startNextRound() {
      A.assertSigianGameplayExecution?.(this);
      if (this.state.gameOver) return;
      this.state.round += 1;
      ["player", "enemy"].forEach(side => {
        const fighter = this.getFighter(side);
        fighter.flags.cardPlayedThisTurn = false;
        A.SCHOOLS.forEach(school => {
          fighter.power[school.id] = Math.min(
            this.rules.maxPower,
            fighter.power[school.id] + this.getEffectivePowerGain(side, school.id)
          );
        });
      });
      this.beginSideTurn("player");
      this.state.pendingCardId = null;
      this.state.phase = A.PHASES.PLAYER_SELECT;
      this.addLog(`Round ${this.state.round}: i poteri elementali aumentano.`);
    }

    checkWinner() {
      A.assertSigianGameplayExecution?.(this);
      if (A.isSigianGrimorio65Engine?.(this) && !turnEndCheckpoints.has(this)) return this.state.winner;
      if (this.state.player.hp <= 0 || this.state.enemy.hp <= 0) {
        this.state.gameOver = true;
        if (this.state.player.hp <= 0 && this.state.enemy.hp <= 0) this.state.winner = "draw";
        else this.state.winner = this.state.enemy.hp <= 0 ? "player" : "enemy";
        this.state.phase = A.PHASES.GAME_OVER;
        this.addLog(this.state.winner === "draw" ? "Il duello termina in parità." : `${this.state.winner === "player" ? "Hai vinto" : "L'avversario ha vinto"} il duello.`);
      }
      return this.state.winner;
    }

    evaluate(side) {
      A.assertSigianGameplayExecution?.(this);
      const enemySide = this.getOpponentSide(side);
      const self = this.getFighter(side);
      const enemy = this.getFighter(enemySide);
      const boardValue = fighter => fighter.board.reduce((sum, unit) => sum + (unit ? unit.attack * 1.4 + unit.currentHealth : 0), 0);
      const powerValue = fighter => A.SCHOOLS.reduce((sum, school) => sum + fighter.power[school.id] * 0.18, 0);
      return (self.hp - enemy.hp) * 2 + boardValue(self) - boardValue(enemy) + powerValue(self) - powerValue(enemy);
    }
  }

  // One canonical command transaction: an anomalous chain cannot consume the turn.
  const activeResolutionCommands = new WeakSet();
  for (const name of ["playMove", "playSelected", "attackNext", "attackUnitFromEffect", "finishAttack"]) {
    const implementation = GameEngine.prototype[name];
    GameEngine.prototype[name] = function (...args) {
      if (!A.isSigianGrimorio65Engine?.(this) || activeResolutionCommands.has(this)) return implementation.apply(this, args);
      const before = A.deepClone(this.state);
      activeResolutionCommands.add(this);
      try { return implementation.apply(this, args); }
      catch (error) { this.state = before; throw error; }
      finally { activeResolutionCommands.delete(this); }
    };
  }
  A.GameEngine = GameEngine;
  A.GAME_STATE_VERSION = CURRENT_STATE_VERSION;
  A.ENGINE_EVENT_CONTRACT_VERSION = EVENT_CONTRACT_VERSION;
  A.normalizeEngineEvent = normalizeEngineEvent;
  A.normalizeEngineEvents = normalizeEngineEvents;
  A.restoreGameSnapshot = restoreSnapshot;
})(window.Arcane = window.Arcane || {});
