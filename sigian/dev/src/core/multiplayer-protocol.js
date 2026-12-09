(function (A) {
  "use strict";

  const PROTOCOL_VERSION = 5;
  const COMMANDS = Object.freeze({
    SELECT: "SELECT",
    CANCEL_SELECTION: "CANCEL_SELECTION",
    PLAY: "PLAY",
    PASS: "PASS",
    ATTACK_NEXT: "ATTACK_NEXT",
    FINISH_ATTACK: "FINISH_ATTACK",
    BEGIN_PLAY: "BEGIN_PLAY"
  });

  function canonicalize(value) {
    if (Array.isArray(value)) return value.map(canonicalize);
    if (value && typeof value === "object") {
      return Object.keys(value).sort().reduce((result, key) => {
        if (value[key] !== undefined) result[key] = canonicalize(value[key]);
        return result;
      }, {});
    }
    return value;
  }

  function stableStringify(value) {
    return JSON.stringify(canonicalize(value));
  }

  function checksum(value) {
    const text = stableStringify(value);
    let hash = 0x811c9dc5;
    for (let index = 0; index < text.length; index += 1) {
      hash ^= text.charCodeAt(index);
      hash = Math.imul(hash, 0x01000193);
    }
    return `fnv1a32:${(hash >>> 0).toString(16).padStart(8, "0")}`;
  }

  function stateChecksum(engine) {
    return checksum(engine.snapshot());
  }

  function expectedActor(engine) {
    const phase = engine.state.phase;
    if ([A.PHASES.PLAYER_SELECT, A.PHASES.PLAYER_TARGET, A.PHASES.PLAYER_ATTACK].includes(phase)) return "player";
    if ([A.PHASES.ENEMY_THINK, A.PHASES.ENEMY_PLAY, A.PHASES.ENEMY_ATTACK].includes(phase)) return "enemy";
    return null;
  }

  function applyCommand(engine, command) {
    const payload = command.payload || {};
    switch (command.type) {
      case COMMANDS.SELECT:
        return engine.selectCard(String(payload.cardId || ""));
      case COMMANDS.CANCEL_SELECTION:
        return engine.cancelSelection()
          ? { ok: true, phase: engine.state.phase }
          : { ok: false, reason: "Non c'è una selezione da annullare." };
      case COMMANDS.PLAY:
        return engine.playMove(command.actor, {
          type: "play",
          cardId: String(payload.cardId || ""),
          slot: payload.slot === null || payload.slot === undefined ? null : Number(payload.slot),
          ...(payload.targets !== undefined ? { targets: A.deepClone(payload.targets) } : {})
        });
      case COMMANDS.PASS:
        return engine.pass(command.actor);
      case COMMANDS.ATTACK_NEXT:
        return engine.attackNext(command.actor);
      case COMMANDS.FINISH_ATTACK:
        return engine.finishAttack(command.actor);
      case COMMANDS.BEGIN_PLAY:
        if (command.actor !== "enemy") return { ok: false, reason: "Solo il lato nemico può iniziare questa fase." };
        return engine.beginEnemyPlay()
          ? { ok: true, phase: engine.state.phase }
          : { ok: false, reason: "La fase di gioco nemica non può iniziare adesso." };
      default:
        return { ok: false, reason: `Comando non supportato: ${command.type}.` };
    }
  }

  class CommandSession {
    constructor(engine, options = {}) {
      if (!engine?.snapshot || !engine?.state) throw new Error("È richiesto un GameEngine valido.");
      const handle = A.getSigianExperimentalContext?.(engine);
      if ((handle || options.experimentalContext) && handle !== options.experimentalContext) {
        throw new Error("SIGIAN experimental: explicit-local-session-required");
      }
      const profile = A.getSigianGameplayProfile?.(engine);
      if (profile || options.gameplayProfile !== undefined) {
        A.validateSigianGameplaySelection(options.gameplayProfile, handle);
        if (A.stableStringify(profile) !== A.stableStringify(options.gameplayProfile)) throw new Error("SIGIAN experimental: explicit-gameplay-session-required");
        if ((options.protocolVersion ?? PROTOCOL_VERSION) !== profile.protocolVersion) throw new Error("SIGIAN experimental: incompatible-gameplay-protocol");
      }
      this.gameplayProfile = profile;
      this.experimentalContext = handle || null;
      this.engine = engine;
      this.matchId = String(options.matchId || `duel:${engine.state.seed}`);
      this.protocolVersion = Number(options.protocolVersion || PROTOCOL_VERSION);
      this.sequence = Number(options.sequence || 0);
      this.initialSnapshot = A.deepClone(options.initialSnapshot || engine.snapshot());
      if (handle) A.validateSigianExperimentalSnapshot(this.initialSnapshot, handle);
      A.validateSigianGameplaySnapshot?.(this.initialSnapshot, options);
      this.history = [];
    }

    get checksum() {
      return stateChecksum(this.engine);
    }

    createCommand(actor, type, payload = {}) {
      return {
        ...(this.gameplayProfile ? { sigianGameplay: A.deepClone(this.gameplayProfile) } : {}),
        protocolVersion: this.protocolVersion,
        matchId: this.matchId,
        sequence: this.sequence + 1,
        actor,
        type,
        payload: A.deepClone(payload),
        previousChecksum: this.checksum
      };
    }

    dispatch(command) {
      const before = this.engine.snapshot();
      const beforeChecksum = checksum(before);
      const reject = reason => ({ ok: false, reason, sequence: this.sequence, checksum: beforeChecksum });
      const rollback = () => {
        this.engine.rules = A.deepClone(before.rules);
        this.engine.state = A.deepClone(before.state);
      };

      if (this.gameplayProfile && stableStringify(command?.sigianGameplay) !== stableStringify(this.gameplayProfile)) return reject("SIGIAN experimental: command-gameplay-mismatch");
      if (!this.gameplayProfile && command?.sigianGameplay !== undefined) return reject("SIGIAN experimental: command-gameplay-mismatch");
      if (!command || typeof command !== "object") return reject("Comando non valido.");
      if (command.protocolVersion !== this.protocolVersion) return reject("Versione del protocollo incompatibile.");
      if (command.matchId !== this.matchId) return reject("Il comando appartiene a un'altra partita.");
      if (command.sequence !== this.sequence + 1) return reject("Sequenza del comando non valida.");
      if (command.previousChecksum !== beforeChecksum) return reject("Stato desincronizzato.");
      if (!["player", "enemy"].includes(command.actor)) return reject("Giocatore non valido.");
      if (expectedActor(this.engine) !== command.actor) return reject("Il comando non appartiene al giocatore attivo.");

      let result;
      try {
        result = applyCommand(this.engine, command);
        if (!result?.ok) {
          rollback();
          return reject(result?.reason || "Comando rifiutato.");
        }
        if (this.gameplayProfile) {
          A.validateSigianGameplayEvents(this.engine, result.events || []);
          if (result.event) A.validateSigianGameplayEvents(this.engine, [result.event]);
        }
        if (typeof A.restoreGameSnapshot === "function") A.restoreGameSnapshot(this.engine.snapshot(), { experimentalContext: this.experimentalContext, gameplayProfile: this.gameplayProfile });
      } catch (error) {
        rollback();
        return reject(`Comando annullato: ${error?.message || "errore interno"}`);
      }

      this.sequence = command.sequence;
      const accepted = A.deepClone(command);
      this.history.push(accepted);
      return {
        ok: true,
        sequence: this.sequence,
        checksum: this.checksum,
        command: accepted,
        result
      };
    }

    exportReplay() {
      return {
        ...(this.gameplayProfile ? { sigianGameplay: A.deepClone(this.gameplayProfile) } : {}),
        protocolVersion: this.protocolVersion,
        matchId: this.matchId,
        initialSnapshot: A.deepClone(this.initialSnapshot),
        commands: A.deepClone(this.history),
        finalChecksum: this.checksum
      };
    }
  }

  function replayCommands(replay, cards, options = {}) {
    if (replay?.protocolVersion !== PROTOCOL_VERSION) throw new Error("Versione replay incompatibile.");
    if (replay.sigianGameplay !== undefined || options.gameplayProfile !== undefined) {
      A.validateSigianGameplaySelection(options.gameplayProfile, options.experimentalContext);
      if (options.gameplayProfile === undefined || stableStringify(replay.sigianGameplay) !== stableStringify(options.gameplayProfile)) throw new Error("SIGIAN experimental: replay-gameplay-mismatch");
    }
    const engine = A.GameEngine.fromSnapshot(replay.initialSnapshot, cards, options);
    if (options.grimoireId) {
      const runtime = A.installSigianGrimoireRuntime(engine, options.grimoireId);
      if (!runtime.ready) throw new Error("Grimorio personale non disponibile per il replay.");
    }
    const session = new CommandSession(engine, {
      matchId: replay.matchId,
      protocolVersion: replay.protocolVersion,
      initialSnapshot: replay.initialSnapshot,
      experimentalContext: options.experimentalContext,
      gameplayProfile: options.gameplayProfile
    });
    for (const command of replay.commands || []) {
      const outcome = session.dispatch(command);
      if (!outcome.ok) throw new Error(`Replay interrotto al comando ${command.sequence}: ${outcome.reason}`);
    }
    if (replay.finalChecksum && replay.finalChecksum !== session.checksum) {
      throw new Error("Checksum finale del replay non valido.");
    }
    return session;
  }

  A.MULTIPLAYER_PROTOCOL_VERSION = PROTOCOL_VERSION;
  A.MULTIPLAYER_COMMANDS = COMMANDS;
  A.stableStringify = stableStringify;
  A.stateChecksum = stateChecksum;
  A.CommandSession = CommandSession;
  A.replayCommands = replayCommands;
})(window.Arcane = window.Arcane || {});
