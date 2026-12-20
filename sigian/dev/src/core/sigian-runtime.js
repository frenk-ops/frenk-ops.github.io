(function (A) {
  "use strict";

  // Local manifest capabilities are deliberately separate from collectible registries.
  // A snapshot is a reference, never authority to register or execute definitions.
  const experimentalManifests = new Map();
  const experimentalVersions = new Map();
  // Session-local tombstones survive removal/revocation, just like manifest versions.
  const experimentalDefinitionHistory = new Map();
  const experimentalHandles = new WeakMap();
  const experimentalEngines = new WeakMap();
  const hybridCapabilities = new WeakMap();
  const experimentalPrefix = "sigian-experimental:";
  const canonicalJson = value => JSON.stringify(value, function (key, item) {
    return item && !Array.isArray(item) && typeof item === "object"
      ? Object.fromEntries(Object.keys(item).sort().map(name => [name, item[name]])) : item;
  });
  function experimentalError(reason) { throw new Error(`SIGIAN experimental: ${reason}`); }
  function plainJson(value, seen = new Set()) {
    if (value === null || typeof value === "string" || typeof value === "boolean") return true;
    if (typeof value === "number") return Number.isFinite(value);
    if (!value || typeof value !== "object" || seen.has(value)
      || (!Array.isArray(value) && Object.prototype.toString.call(value) !== "[object Object]")) return false;
    seen.add(value);
    const valid = Object.values(value).every(item => plainJson(item, seen));
    seen.delete(value);
    return valid;
  }
  function exactKeys(value, keys) {
    return value && typeof value === "object" && !Array.isArray(value) && Object.keys(value).length === keys.length
      && keys.every(key => Object.prototype.hasOwnProperty.call(value, key));
  }
  // R0/R1 identifies the target contract without falling back to legacy gameplay.
  // This capability is bound to I0/B0 authority; it is not a second registry.
  const gameplayProfiles = new WeakMap();
  const gameplayCapabilities = new WeakMap();
  const grimorio65Profile = Object.freeze({
    schemaVersion: 1, id: "sigian-grimorio65", gameplayVersion: 1,
    eventSchemaVersion: 1, payloadVersions: Object.freeze({ experimentalCastPayment: 1 }),
    manifestSchemaVersion: 2, manifestRuntimeVersion: 2,
    snapshotVersion: 2, protocolVersion: 5, implementation: "r1-context-only"
  });
  const b0GameplayProfile = Object.freeze({ ...grimorio65Profile, id: "sigian-i1b0", implementation: "legacy-b0" });
  const executableGrimorio65Profile = Object.freeze({ ...grimorio65Profile, implementation: "r2-r3" });
  A.getSigianExecutableGrimorio65Profile = () => cloneRuntime(executableGrimorio65Profile);
  A.getSigianI1B0GameplayProfile = () => cloneRuntime(b0GameplayProfile);
  A.getSigianGrimorio65Profile = () => cloneRuntime(grimorio65Profile);
  function validateGameplayTuple(profile, handle) {
    if (!plainJson(profile) || ![grimorio65Profile, b0GameplayProfile, executableGrimorio65Profile].some(known => canonicalJson(profile) === canonicalJson(known))) experimentalError("incompatible-gameplay-profile");
    const record = experimentalRecord(handle);
    if (record.manifest.schemaVersion !== 2 || record.manifest.runtimeVersion !== 2) experimentalError("incompatible-gameplay-manifest");
    if (A.ENGINE_EVENT_CONTRACT_VERSION !== profile.eventSchemaVersion || A.GAME_STATE_VERSION !== profile.snapshotVersion) {
      experimentalError("incompatible-gameplay-runtime");
    }
  };
  A.createSigianGameplayContext = function (handle, profile) {
    validateGameplayTuple(profile, handle);
    const required = gameplayCapabilities.get(handle);
    if (required && canonicalJson(required) !== canonicalJson(profile)) experimentalError("gameplay-token-mismatch");
    const token = Object.freeze({});
    experimentalHandles.set(token, experimentalRecord(handle));
    gameplayCapabilities.set(token, cloneRuntime(profile));
    return token;
  };
  // Trusted local caller only. Serialized snapshots never grant this capability.
  A.createSigianHybridGameplayContext = function(handle, profile, selection) {
    const record = experimentalRecord(handle);
    if (!exactKeys(selection, ["schemaVersion", "id", "version", "newIds", "legacyIds"]) || selection.schemaVersion !== 1
      || selection.version !== 1 || !["hybrid20", "dev-matchup"].includes(selection.id)
      || !Array.isArray(selection.newIds) || !Array.isArray(selection.legacyIds)
      || !selection.legacyIds.length || (selection.id === "hybrid20" && !selection.newIds.length)
      || new Set([...selection.newIds, ...selection.legacyIds]).size !== selection.newIds.length + selection.legacyIds.length)
      experimentalError("invalid-hybrid-selection");
    const native = A.getCardSet("astral-original").map(c => A.normalizeCard(c));
    const cards = Object.fromEntries(selection.legacyIds.map(id => { const card = native.find(c => c.id === id);
      if (!card || !id.startsWith("astral_") || record.byId[id]) experimentalError("invalid-hybrid-legacy");
      return [id, cloneRuntime(card)]; }));
    if (selection.newIds.some(id => !record.byId[id])) experimentalError("invalid-hybrid-definition");
    const formulas = A.buildSigianFormulaCatalog(native).byId;
    const selectedFormulas = Object.fromEntries(selection.legacyIds.map(id => [id, formulas[id]]));
    if (Object.values(selectedFormulas).some(f => !f)) experimentalError("invalid-hybrid-legacy-formula");
    const token = A.createSigianGameplayContext(handle, profile);
    hybridCapabilities.set(token, { selection: cloneRuntime(selection), cards, formulas: cloneRuntime(selectedFormulas),
      ref: { ...cloneRuntime(selection), contentKey: canonicalJson({selection, cards, formulas:selectedFormulas}) } });
    return token;
  };
  A.isSigianHybridLegacyCard = (engine, card) => {
    const native = hybridCapabilities.get(experimentalEngines.get(engine))?.cards[card?.id];
    if (native && !matchesExpectedCard(card, native)) experimentalError("hybrid-legacy-card-mismatch");
    return Boolean(native);
  };
  A.validateSigianGameplaySelection = function (profile, handle) {
    const required = handle && gameplayCapabilities.get(handle);
    if (profile === undefined && !required) return;
    if (!required || canonicalJson(profile) !== canonicalJson(required)) experimentalError("gameplay-token-mismatch");
    validateGameplayTuple(profile, handle);
  };
  A.installSigianGameplayProfile = function (engine, profile) {
    if (profile === undefined) return;
    if (gameplayProfiles.has(engine)) experimentalError("gameplay-profile-already-installed");
    const handle = experimentalEngines.get(engine);
    A.validateSigianGameplaySelection(profile, handle);
    if (canonicalJson(engine.rules) !== canonicalJson({ ...A.DEFAULT_RULESET, ...A.ASTRAL_ORIGINAL_RULESET })
      || engine.state.rulesetId !== A.ASTRAL_ORIGINAL_RULESET.id) experimentalError("incompatible-gameplay-rules");
    gameplayProfiles.set(engine, { profile: cloneRuntime(profile), handle, rules: canonicalJson(engine.rules) });
  };
  A.getSigianGameplayProfile = function (engine) {
    const binding = gameplayProfiles.get(engine);
    if (!binding) return undefined;
    if (binding.handle !== experimentalEngines.get(engine) || binding.rules !== canonicalJson(engine.rules) || engine.state.rulesetId !== A.ASTRAL_ORIGINAL_RULESET.id) experimentalError("gameplay-binding-mismatch");
    A.validateSigianGameplaySelection(binding.profile, binding.handle);
    return cloneRuntime(binding.profile);
  };
  A.validateSigianGameplaySnapshot = function (snapshot, options) {
    if (snapshot.sigianGameplay === undefined && options.gameplayProfile === undefined && !gameplayCapabilities.has(options.experimentalContext)) return;
    A.validateSigianGameplaySelection(options.gameplayProfile, options.experimentalContext);
    if (options.gameplayProfile === undefined) experimentalError("snapshot-gameplay-mismatch");
    if (snapshot.state?.version !== options.gameplayProfile.snapshotVersion) experimentalError("incompatible-gameplay-snapshot-version");
    if (canonicalJson(snapshot.rules) !== canonicalJson({ ...A.DEFAULT_RULESET, ...A.ASTRAL_ORIGINAL_RULESET })
      || snapshot.state?.rulesetId !== A.ASTRAL_ORIGINAL_RULESET.id) experimentalError("incompatible-gameplay-rules");
    if (!plainJson(snapshot.sigianGameplay) || options.gameplayProfile === undefined
      || canonicalJson(snapshot.sigianGameplay) !== canonicalJson(options.gameplayProfile)) experimentalError("snapshot-gameplay-mismatch");
  };
  A.assertSigianGameplayExecution = function (engine) {
    // Validate even non-cast commands, before any phase/resource mutation.
    const handle = experimentalEngines.get(engine);
    if (handle) experimentalRecord(handle);
    const profile = A.getSigianGameplayProfile(engine);
    if (profile?.implementation === "r1-context-only") experimentalError("gameplay-not-implemented-r2-r3-required");
    if (profile) A.validateSigianExperimentalEngine(engine, handle);
  };
  A.validateSigianGameplayEvents = function (engine, events) {
    const profile = A.getSigianGameplayProfile(engine);
    if (!profile) return;
    if (!Array.isArray(events)) experimentalError("invalid-gameplay-events");
    for (const event of events) {
      // schemaVersion on this legacy flat record has a type-specific domain.
      const expected = event?.type === "experimentalCastPayment"
        ? profile.payloadVersions.experimentalCastPayment : profile.eventSchemaVersion;
      if (!event || typeof event.type !== "string" || event.schemaVersion !== expected) experimentalError("incompatible-event-or-payload-version");
    }
  };
  function supportsSigianTributeSpell(recipe) {
    const tribute = recipe?.constraint;
    return recipe?.type === "spell" && tribute?.definitionId === "v2-constraint-tribute-school"
      && A.SCHOOLS.some(school => school.id === tribute.school)
      && Number.isInteger(tribute.grade) && tribute.grade >= 1 && tribute.grade <= 5
      && tribute.grade === tribute.intensity;
  }
  A.supportsSigianTributeSpell = supportsSigianTributeSpell;
  A.supportsSigianPersonalErosion = function (recipe) {
    const c = recipe?.constraint;
    return recipe?.type === "creature" && c?.definitionId === "v2-constraint-erosion-school"
      && A.SCHOOLS.some(school => school.id === c.school)
      && Number.isInteger(c.grade) && c.grade >= 1 && c.grade <= 5 && c.grade === c.intensity;
  };
  A.supportsSigianPersonalDamageThreshold = function (recipe) {
    const constraint = recipe?.constraint;
    const band = [[1,3], [4,6], [7,10], [11,15], [16,20]][constraint?.grade - 1];
    const sigil = recipe?.sigils?.[0];
    return recipe?.type === "creature" && constraint?.definitionId === "v2-constraint-threshold-school"
      && A.SCHOOLS.some(school => school.id === constraint.school)
      && band && Number.isInteger(constraint.threshold) && constraint.threshold >= band[0] && constraint.threshold <= band[1]
      && recipe.sigils.length === 1 && sigil.sigilId === "damage"
      && sigil.config.when === "onDeploy" && sigil.config.target === "enemy-hero"
      && !sigil.modifiers.some(modifier => modifier.id.startsWith("activation-"));
  };
  A.supportsSigianFriendlyWaveSpell = function (recipe) {
    const c = recipe?.constraint;
    const band = [[1,3], [4,6], [7,10], [11,15], [16,20]][c?.grade - 1];
    return recipe?.type === "spell" && c?.definitionId === "v2-constraint-friendly-fire-limit"
      && A.SCHOOLS.some(school => school.id === c.school)
      && band && Number.isInteger(c.threshold) && c.threshold >= band[0] && c.threshold <= band[1]
      && recipe.sigils.length === 1 && recipe.sigils[0].sigilId === "wave"
      && recipe.sigils[0].config.scope === "field"
      && !recipe.sigils[0].modifiers.some(modifier => modifier.id.startsWith("constraint-"));
  };

  A.supportsSigianPersonalFriendlyFire = function (recipe) {
    const [wave, subtraction] = recipe?.sigils || [];
    return recipe?.type === "spell" && recipe.constraint?.definitionId === "v2-constraint-friendly-fire"
      && recipe.sigils.length === 2
      && wave?.sigilId === "wave" && wave.config.scope === "field" && wave.config.when === "onDeploy"
      && !wave.modifiers.length
      && subtraction?.sigilId === "subtraction" && subtraction.config.scope === "all-powers"
      && subtraction.config.when === "onDeploy" && subtraction.config.side !== "self" && !subtraction.modifiers.length;
  };

  function compileExperimentalManifest(input) {
    if (!plainJson(input) || !exactKeys(input, ["schemaVersion", "id", "version", "runtimeVersion", "scope", "localPolicy", "definitions"])
      || ![1, 2].includes(input.schemaVersion) || input.runtimeVersion !== input.schemaVersion || input.scope !== "local-only"
      || !/^[a-z][a-z0-9-]{0,63}$/.test(input.id) || !Number.isSafeInteger(input.version) || input.version < 1
      || !Array.isArray(input.definitions)) experimentalError("invalid-manifest-or-policy");
    const executable = input.schemaVersion === 2;
    const policy = { schemaVersion: 1, kind: "explicit-school-power-v1", effectPower: "before-payment", payment: "after-effects", modifiers: "none" };
    if (executable ? canonicalJson(input.localPolicy) !== canonicalJson(policy) : input.localPolicy !== null) {
      experimentalError("invalid-manifest-or-policy");
    }
    const manifest = cloneRuntime(input);
    const byId = Object.create(null);
    for (const entry of manifest.definitions) {
      const recipe = entry?.recipe;
      if (!exactKeys(entry, executable ? ["version", "recipe", "localCost"] : ["version", "recipe"]) || !Number.isSafeInteger(entry.version) || entry.version < 1
        || !exactKeys(recipe, ["schemaVersion", "id", "school", "type", "stats", "presentation", "sigils", "constraint", "metadata"])
        || !exactKeys(recipe.metadata, []) || !exactKeys(recipe.stats, recipe.type === "creature" ? ["attack", "health"] : [])
        || !["spell", "creature"].includes(recipe.type) || recipe.schemaVersion !== A.SIGIAN_RECIPE_SCHEMA_VERSION
        || typeof recipe.id !== "string" || !recipe.id.startsWith(`${experimentalPrefix}${manifest.id}:`)
        || !/^[a-z0-9-]+$/.test(recipe.id.slice(`${experimentalPrefix}${manifest.id}:`.length))
        || byId[recipe.id] || (recipe.constraint !== null && !(executable && (supportsSigianTributeSpell(recipe) || A.supportsSigianPersonalFriendlyFire(recipe))))
        || (recipe.type === "creature" && (!Number.isSafeInteger(recipe.stats?.attack) || recipe.stats.attack < 0
          || !Number.isSafeInteger(recipe.stats?.health) || recipe.stats.health < 1))) experimentalError("invalid-definition");
      if (executable && (!exactKeys(entry.localCost, ["amount", "approvalRef"])
        || !Number.isSafeInteger(entry.localCost.amount) || entry.localCost.amount < 0
        || typeof entry.localCost.approvalRef !== "string" || !entry.localCost.approvalRef.trim()
        || entry.localCost.approvalRef !== entry.localCost.approvalRef.trim())) experimentalError("invalid-local-cost");
      const validation = A.validateFormulaRecipe(recipe, { allowReservedSigils: true, allowExperimentalLocal: true });
      if (!validation.valid || canonicalJson(validation.recipe) !== canonicalJson(recipe)) experimentalError("invalid-recipe");
      // Compiler cost/level stay structural. Only the explicit v2 policy authorizes payment.
      const formula = A.compileFormulaRecipe(recipe, { set: "sigian-experimental-local", allowPersonalFriendlyFire:executable, validation: { allowReservedSigils: true, allowExperimentalLocal: true } });
      const selfDeath = formula.sigils.filter(sigil => sigil.trigger === "onSelfDeath");
      if (selfDeath.some(s => s.effect === A.SIGIAN_EFFECTS.RESURRECT) && selfDeath.some(s => s.effect !== A.SIGIAN_EFFECTS.RESURRECT)) experimentalError("unresolved-mixed-self-death-precedence");
      byId[recipe.id] = { version: entry.version, formula, ...(executable ? { localCost: entry.localCost } : {}) };
    }
    const ref = { schemaVersion: manifest.schemaVersion, id: manifest.id, version: manifest.version,
      runtimeVersion: manifest.runtimeVersion, contentKey: canonicalJson({ manifest, compiled: byId }) };
    return { manifest, byId, ref };
  }
  function experimentalRecord(handle) {
    const record = handle && experimentalHandles.get(handle);
    if (!record || experimentalManifests.get(record.manifest.id) !== record) experimentalError("missing-or-obsolete-manifest");
    return record;
  }
  A.registerSigianExperimentalManifest = function registerSigianExperimentalManifest(manifest) {
    const candidate = compileExperimentalManifest(manifest);
    const current = experimentalManifests.get(manifest.id);
    if (current && current.ref.contentKey === candidate.ref.contentKey) return current.handle;
    if (manifest.version <= (experimentalVersions.get(manifest.id) || 0)) experimentalError("immutable-or-obsolete-version");
    const previous = experimentalDefinitionHistory.get(manifest.id);
    if (previous && manifest.runtimeVersion < previous.runtimeVersion) experimentalError("obsolete-runtime-version");
    const definitions = new Map(previous?.definitions || []);
    for (const entry of candidate.manifest.definitions) {
      const old = definitions.get(entry.recipe.id);
      const content = canonicalJson(entry);
      if (old && (entry.version < old.version || entry.version === old.version && content !== old.content)) {
        experimentalError("immutable-or-obsolete-definition-version");
      }
      definitions.set(entry.recipe.id, { version: entry.version, content });
    }
    // Commit all history only after the complete candidate has passed validation.
    candidate.handle = Object.freeze({});
    experimentalHandles.set(candidate.handle, candidate);
    experimentalManifests.set(manifest.id, candidate);
    experimentalVersions.set(manifest.id, manifest.version);
    experimentalDefinitionHistory.set(manifest.id, { runtimeVersion: manifest.runtimeVersion, definitions });
    return candidate.handle;
  };
  A.unregisterSigianExperimentalManifest = function unregisterSigianExperimentalManifest(handle) {
    const record = experimentalRecord(handle);
    experimentalManifests.delete(record.manifest.id);
  };
  A.getSigianExperimentalManifestReference = function getSigianExperimentalManifestReference(handle) {
    const ref = cloneRuntime(experimentalRecord(handle).ref);
    const hybrid = hybridCapabilities.get(handle);
    return hybrid ? { ...ref, hybrid:cloneRuntime(hybrid.ref) } : ref;
  };
  A.getSigianExperimentalContext = engine => experimentalEngines.get(engine) || null;
  A.validateSigianExperimentalSnapshot = function validateSigianExperimentalSnapshot(snapshot, handle) {
    if (snapshot.sigianExperimental === undefined && !handle) return;
    const record = experimentalRecord(handle);
    if (!plainJson(snapshot.sigianExperimental) || canonicalJson(snapshot.sigianExperimental) !== canonicalJson(A.getSigianExperimentalManifestReference(handle))) {
      experimentalError("snapshot-manifest-mismatch");
    }
    // Recompile on restore: dependency/compiler drift cannot silently reinterpret a save.
    if (compileExperimentalManifest(record.manifest).ref.contentKey !== record.ref.contentKey) experimentalError("incompatible-compiler-or-definitions");
  };
  // Only private catalogue records are stable. Always read live cards again,
  // including nested values. Preserve canonical equality for reordered keys.
  const expectedCards = new WeakMap();
  function matchesExpectedCard(card, record, compiled = false) {
    let expected = expectedCards.get(record);
    if (!expected) {
      const value = compiled ? A.normalizeCard(A.materializeLegacyCardFromFormula(record.formula)) : record;
      expected = { json: JSON.stringify(value), canonical: canonicalJson(value) };
      expectedCards.set(record, expected);
    }
    return JSON.stringify(card) === expected.json || canonicalJson(card) === expected.canonical;
  }

  A.validateSigianExperimentalEngine = function validateSigianExperimentalEngine(engine, handle) {
    const record = handle ? experimentalRecord(handle) : null;
    if (record && engine.rules.id !== A.ASTRAL_ORIGINAL_RULESET?.id) experimentalError("unsupported-ruleset");
    const check = (card, mutableInstance = false) => {
      if (!card) return;
      if (record) {
        const hybrid = hybridCapabilities.get(handle), legacy = hybrid?.cards[card.id];
        if (legacy) {
          if (card.formulaInstanceId || card.formulaEvaluation || card.formulaRecipe || card.lifecycleState) experimentalError("production-metadata-forbidden");
          if (card.school !== legacy.school || card.type !== legacy.type || (!mutableInstance && !matchesExpectedCard(card, legacy))) experimentalError("hybrid-legacy-card-mismatch");
          return;
        }
        if (hybrid && !hybrid.selection.newIds.includes(card.id)) experimentalError("unauthorized-hybrid-definition");
        const definition = record.byId[card.id];
        if (!definition) experimentalError("unauthorized-definition");
        if (card.formulaInstanceId || card.formulaEvaluation || card.formulaRecipe || card.lifecycleState) experimentalError("production-metadata-forbidden");
        const formula = definition.formula;
        if (card.school !== formula.school || card.type !== formula.type) experimentalError("definition-identity-mismatch");
        if (!mutableInstance && !matchesExpectedCard(card, definition, true)) {
          experimentalError("definition-card-mismatch");
        }
      } else if (String(card.id || "").startsWith(experimentalPrefix)) experimentalError("context-required");
    };
    (engine.cards || []).forEach(card => check(card));
    for (const side of ["player", "enemy"]) {
      (engine.state?.[side]?.hand || []).forEach(card => check(card));
      (engine.state?.[side]?.board || []).forEach(card => check(card, true));
    }
    if (record && Object.keys(engine.__sigianFormulaOverrides || {}).length) experimentalError("temporary-overrides-forbidden");
  };
  A.installSigianExperimentalContext = function installSigianExperimentalContext(engine, handle, gameplayProfile) {
    A.validateSigianGameplaySelection(gameplayProfile, handle);
    if (experimentalEngines.has(engine)) experimentalError("context-already-installed");
    if (engine.rules.id !== A.ASTRAL_ORIGINAL_RULESET?.id) experimentalError("unsupported-ruleset");
    A.validateSigianExperimentalEngine(engine, handle);
    experimentalRecord(handle);
    experimentalEngines.set(engine, handle);
  };
  A.removeSigianExperimentalContext = function removeSigianExperimentalContext(engine) {
    if (!experimentalEngines.has(engine)) return;
    if (gameplayProfiles.has(engine)) experimentalError("gameplay-context-pinned");
    if (engine.cards.length || engine.state.pendingCardId || ["player", "enemy"].some(side =>
      engine.state[side].hand.length || engine.state[side].board.some(Boolean) || engine.state[side].revealedCards.length)) {
      experimentalError("context-in-use");
    }
    experimentalEngines.delete(engine);
  };
  A.getSigianExperimentalFormula = function getSigianExperimentalFormula(engine, id) {
    const handle = experimentalEngines.get(engine);
    const record = experimentalRecord(handle);
    const hybrid = hybridCapabilities.get(handle);
    if (hybrid?.formulas[id]) return cloneRuntime(hybrid.formulas[id]);
    if (hybrid && !hybrid.selection.newIds.includes(id)) experimentalError("unauthorized-hybrid-definition");
    const definition = record.byId[id];
    if (!definition) experimentalError("unauthorized-definition");
    return cloneRuntime(definition.formula);
  };
  A.getSigianExperimentalExecution = function getSigianExperimentalExecution(engine, card) {
    const handle = experimentalEngines.get(engine);
    const record = experimentalRecord(handle);
    A.validateSigianExperimentalEngine(engine, handle);
    const hybrid = hybridCapabilities.get(handle);
    if (hybrid?.cards[card?.id]) {
      if (!matchesExpectedCard(card, hybrid.cards[card.id])) experimentalError("hybrid-legacy-card-mismatch");
      return null;
    }
    if (hybrid && !hybrid.selection.newIds.includes(card?.id)) experimentalError("unauthorized-hybrid-definition");
    const definition = record.byId[card?.id];
    if (!definition) experimentalError("unauthorized-definition");
    if (!matchesExpectedCard(card, definition, true)) {
      experimentalError("definition-card-mismatch");
    }
    if (definition.formula.sigils.some(sigil => configOf(sigil).resolutionTrait || sigil.effect === A.SIGIAN_EFFECTS.DEATH_CURSE || sigil.trigger === "onSelfDeath" && sigil.effect !== A.SIGIAN_EFFECTS.RESURRECT) && !A.isSigianGrimorio65Engine(engine)) experimentalError("resolution-profile-required");
    if (record.manifest.schemaVersion === 1) return null;
    return { cost: definition.localCost.amount, approvalRef: definition.localCost.approvalRef,
      definitionVersion: definition.version, manifest: cloneRuntime(record.ref) };
  };

  const resolutionContexts = new WeakMap();
  const resolutionTraitIds = ["death-souls-v1", "prevent-destruction-v1", "damaged-power-v1"];
  // Reserved native primitives, no collectible copies or shipped Formula entries.
  resolutionTraitIds.forEach(id => {
    A.registerCanonicalSigil({ id, version: 1, family: "resolution", status: "reserved", gradeModel: { type: "binary" },
      modifierFamilies: [], modifierOptions: {}, configSchema: { capabilityVersion: [1] } });
    A.registerSigianSigilCompiler(id, ({ recipe, sigil }) => {
      if (!recipe.id.startsWith(experimentalPrefix) || recipe.type !== "creature" || sigil.config.capabilityVersion !== 1
        || Object.keys(sigil.config).length !== 1 || sigil.grade != null || sigil.intensity != null || sigil.modifiers.length) experimentalError("invalid-resolution-primitive");
      return [A.createSigil({ id: `${sigil.slotId}:${id}`, kind: A.SIGIAN_SIGIL_KINDS.PASSIVE, trigger: "passive", effect: A.SIGIAN_EFFECTS.PASSIVE,
        modifiers: [A.createModifier({ id: `${sigil.slotId}:config`, kind: A.SIGIAN_MODIFIER_KINDS.CONFIG, params: { capabilityVersion: 1, resolutionTrait: id } })] })];
    });
  });
  A.isSigianGrimorio65Engine = engine => gameplayProfiles.get(engine)?.profile.implementation === "r2-r3";
  function resolutionTraits(engine, unit) {
    return sigilsFor(engine, unit, { effect: A.SIGIAN_EFFECTS.PASSIVE }).map(sigil => configOf(sigil).resolutionTrait).filter(Boolean);
  }
  function hasResolutionTrait(engine, unit, trait) { return resolutionTraits(engine, unit).includes(trait); }
  A.assertSigianResolutionQuiescent = engine => { if (resolutionContexts.has(engine)) experimentalError("resolution-in-progress-snapshot-forbidden"); };
  A.validateSigianResolutionState = function (state, profile, handle) {
    if (profile?.implementation !== "r2-r3") return;
    if (state.sigianDeathCount !== undefined && (!Number.isSafeInteger(state.sigianDeathCount) || state.sigianDeathCount < 0)) experimentalError("invalid-death-count");
    const record = experimentalRecord(handle);
    for (const side of ["player", "enemy"]) for (const unit of state[side].board) if (unit) {
      if (unit.sigianSouls !== undefined && (!Number.isSafeInteger(unit.sigianSouls) || unit.sigianSouls < 0)) experimentalError("invalid-souls");
      if (unit.sigianSouls > 3 && record.byId[unit.id]?.formula.sigils.some(s => configOf(s).resolutionTrait === "prevent-destruction-v1")) experimentalError("invalid-prevention-souls");
      if (unit.sigianDeathCurses !== undefined && (!Array.isArray(unit.sigianDeathCurses) || unit.sigianDeathCurses.some(c =>
        !exactKeys(c, ["schemaVersion", "targetSide"]) || c.schemaVersion !== 1 || !["player", "enemy"].includes(c.targetSide)))) experimentalError("invalid-death-curse");
    }
  };
  A.applySigianDeathCurse = function (engine, targetRef) {
    A.assertSigianGameplayExecution(engine);
    const unit = engine.state[targetRef?.side]?.board?.[targetRef?.slot];
    if (!A.isSigianGrimorio65Engine(engine) && !A.sigianPersonalRebirthRequiresDeath(engine, unit)) experimentalError("resolution-profile-required");
    if (!unit || unit.instanceId !== targetRef.instanceId || unit.currentHealth <= 0) experimentalError("invalid-curse-target");
    (unit.sigianDeathCurses ||= []).push({ schemaVersion: 1, targetSide: targetRef.side });
  };
  function withResolution(engine, events, run) {
    if (!Array.isArray(events)) experimentalError("invalid-resolution-events");
    if (resolutionContexts.has(engine)) return run(resolutionContexts.get(engine));
    A.assertSigianGameplayExecution(engine);
    const before = A.deepClone(engine.state), length = events.length;
    const context = { queue: [], cursor: 0, continuations: [], steps: 0 };
    resolutionContexts.set(engine, context);
    try {
      const result = run(context);
      while (context.cursor < context.queue.length || context.continuations.length) {
        if (++context.steps > 10000) experimentalError("anomalous-resolution-chain");
        if (context.cursor < context.queue.length) context.queue[context.cursor++]();
        else context.continuations.shift()();
      }
      return result;
    } catch (error) { engine.state = before; events.length = length; throw error; }
    finally { resolutionContexts.delete(engine); }
  }
  function orderedUnits(engine, actor) {
    return [actor, engine.getOpponentSide(actor)].flatMap(side => engine.state[side].board.flatMap((unit, slot) => unit ? [{ side, slot, unit }] : []));
  }
  function recognizeDeaths(engine, actor, events, context) {
    if (!["player", "enemy"].includes(actor)) experimentalError("invalid-resolution-controller");
    const population = orderedUnits(engine, actor);
    const candidates = population.filter(x => x.unit.currentHealth <= 0);
    const deaths = [];
    for (const item of candidates) {
      const { unit, side, slot } = item;
      if (hasResolutionTrait(engine, unit, "prevent-destruction-v1") && unit.sigianSouls > 0) {
        unit.sigianSouls--; unit.currentHealth = 1;
        events.push({ type: "sigianDeathPrevented", side, slot, instanceId: unit.instanceId, souls: unit.sigianSouls });
      } else deaths.push(item);
    }
    if (!deaths.length) return;
    const count = (engine.state.sigianDeathCount || 0) + deaths.length;
    if (!Number.isSafeInteger(count)) experimentalError("death-counter-overflow");
    engine.state.sigianDeathCount = count;
    // Eligibility and group counts are captured before any death consequence.
    const observers = population.filter(x => x.unit.currentHealth > 0 || deaths.includes(x));
    for (const item of deaths) {
      item.persistentModifiers = A.deepClone(item.unit.astralPowerModifiers || []);
      A.astralRemovePersistentModifiers(engine, item.unit);
      engine.state[item.side].board[item.slot] = null;
      events.push({ type: "astralDeath", side: item.side, slot: item.slot, cardId: item.unit.id, cardName: item.unit.name,
        instanceId: item.unit.instanceId, deathOrdinal: count - deaths.length + deaths.indexOf(item) + 1 });
    }
    for (const observer of observers) {
      const otherDeaths = deaths.filter(x => x.unit !== observer.unit).length;
      if (hasResolutionTrait(engine, observer.unit, "death-souls-v1")) {
        observer.unit.sigianSouls = (observer.unit.sigianSouls || 0) + otherDeaths;
        if (!Number.isSafeInteger(observer.unit.sigianSouls)) experimentalError("soul-counter-overflow");
      }
    }
    for (const item of deaths) context.queue.push(() => {
      const { unit, side, slot } = item;
      A.sigianResolveDeathCurses(engine, side, unit, events);
      for (const observer of observers) {
        const observerFormula = formulaFor(engine, observer.unit);
        if (observerFormula?.sigils.some(s => s.trigger === "onAnyDeath") && observer.unit !== unit) {
          executeTrigger(engine, observer.side, observerFormula, "onAnyDeath", { source: observer.unit, deadUnit: unit }, events);
        }
      }
      if (hasResolutionTrait(engine, unit, "death-souls-v1")) A.astralApplyHeroDamage(engine, side, engine.getOpponentSide(side), unit.sigianSouls || 0,
        { sourceKind: "effect", sourceUnit: unit, reason: "death-souls" }, events);
      // Existing declarative death triggers retain their declaration order.
      const formula = formulaFor(engine, unit);
      if (formula) executeTrigger(engine, side, formula, "onSelfDeath", { source: unit, slot }, events);
      if (A.sigianResolveSelfDeath(engine, side, slot, unit, events, { afterRealDeath: true })) {
        if (engine.state[side].board[slot]) experimentalError("rebirth-lane-occupied");
        unit.currentHealth = unit.health;
        unit.astralPowerModifiers = item.persistentModifiers;
        for (const mod of unit.astralPowerModifiers) engine.state[mod.targetSide].powerGain[mod.school] += mod.delta;
        engine.state[side].board[slot] = unit;
      }
      recognizeDeaths(engine, side, events, context);
    });
  }
  A.sigianCleanupResolutionDeaths = function (engine, events = [], actor = "player") {
    if (!A.isSigianGrimorio65Engine(engine)) experimentalError("resolution-profile-required");
    return withResolution(engine, events, context => { recognizeDeaths(engine, actor, events, context); return events; });
  };
  A.sigianApplyDamageImpact = function (engine, actor, hits, events = []) {
    if (!A.isSigianGrimorio65Engine(engine)) experimentalError("resolution-profile-required");
    if (!["player", "enemy"].includes(actor)) experimentalError("invalid-resolution-controller");
    return withResolution(engine, events, context => {
      // No mutation/callback during preparation: every mitigation sees the same board.
      let prepared = hits.map(hit => {
        if (!["hero", "creature"].includes(hit.kind) || !["player", "enemy"].includes(hit.targetSide) || !Number.isFinite(hit.amount) || hit.amount < 0) experimentalError("invalid-impact");
        if (hit.kind === "creature" && (!Number.isInteger(hit.slot) || hit.slot < 0 || hit.slot >= engine.rules.boardSize)) experimentalError("invalid-impact-slot");
        const target = hit.kind === "hero" ? engine.state[hit.targetSide] : engine.state[hit.targetSide].board[hit.slot];
        if (hit.instanceId && hit.instanceId !== target?.instanceId) experimentalError("stale-impact-target");
        if (!target || hit.kind !== "hero" && target.currentHealth <= 0) return null;
        const options = hit.options || {}, sourceKind = options.sourceKind || "spell";
        const modified = sourceKind === "spell" ? A.sigianSpellDamage(engine, actor, hit.amount) : Math.trunc(hit.amount);
        const resolved = A.sigianReduceIncomingDamage(engine, hit.targetSide, hit.kind === "hero" ? "hero" : "creature", modified);
        const before = hit.kind === "hero" ? target.hp : target.currentHealth;
        return { ...hit, target, options, sourceKind, modified, resolved, before, actual: Math.min(resolved, Math.max(0, before)) };
      }).filter(Boolean);
      const laneOrder = prepared.filter(hit => hit.kind === "creature").sort((a, b) =>
        (a.targetSide === actor ? 0 : 1) - (b.targetSide === actor ? 0 : 1) || a.slot - b.slot);
      let laneCursor = 0;
      // Non-lane records retain the declared component order; no new Caster priority.
      prepared = prepared.map(hit => hit.kind === "creature" ? laneOrder[laneCursor++] : hit);
      const seen = new Set();
      for (const hit of prepared) {
        if (seen.has(hit.target)) experimentalError("duplicate-impact-target-use-sequential-hits"); seen.add(hit.target);
      }
      for (const hit of prepared) {
        const key = hit.kind === "hero" ? "hp" : "currentHealth";
        hit.target[key] -= hit.resolved;
        if (!Number.isFinite(hit.target[key])) experimentalError("non-finite-impact-result");
      }
      for (const hit of prepared) {
        events.push({ type: hit.kind === "hero" ? "astralHeroDamage" : "astralCreatureDamage", sourceSide: actor, targetSide: hit.targetSide,
          ...(hit.kind === "hero" ? { hp: hit.target.hp } : { slot: hit.slot, targetId: hit.target.id, health: Math.max(0, hit.target.currentHealth) }),
          sourceKind: hit.sourceKind, sourceId: hit.options.sourceUnit?.id || hit.options.sourceCard?.id || null,
          amount: hit.actual, baseAmount: hit.amount, modifiedAmount: hit.modified, resolvedAmount: hit.resolved, reason: hit.options.reason || null });
        context.queue.push(() => {
          const { options, actual } = hit;
          if (hit.kind === "hero") A.sigianOnHeroDamageDealt(engine, actor, options.sourceUnit || null, options.sourceCard || null, actual, events);
          else {
            A.sigianOnUnitDamageDealt(engine, actor, options.sourceUnit || null, options.sourceCard || null, actual, events);
            if (!options.suppressRetaliation) A.sigianOnUnitDamaged(engine, hit.targetSide, hit.slot, hit.target, actor, options.sourceUnit, actual, events);
          }
        });
      }
      for (const hit of prepared) if (hit.kind === "creature" && hit.actual > 0 && hasResolutionTrait(engine, hit.target, "damaged-power-v1")) {
        changePower(engine, hit.targetSide, "nature", 1, "damaged-power", events);
      }
      recognizeDeaths(engine, actor, events, context);
      return prepared.reduce((sum, hit) => sum + hit.actual, 0);
    });
  };

  function modifier(sigil, kind) {
    return (sigil?.modifiers || []).find(item => item.kind === kind) || null;
  }

  function configOf(sigil) {
    return modifier(sigil, A.SIGIAN_MODIFIER_KINDS.CONFIG)?.params || {};
  }

  function targetOf(sigil) {
    return modifier(sigil, A.SIGIAN_MODIFIER_KINDS.TARGET)?.params || null;
  }

  function scaleOf(sigil) {
    return modifier(sigil, A.SIGIAN_MODIFIER_KINDS.SCALE)?.params || null;
  }

  function conditionOf(sigil) {
    return modifier(sigil, A.SIGIAN_MODIFIER_KINDS.CONDITION)?.params || null;
  }

  function sideValue(engine, actingSide, sideRef) {
    if (sideRef === A.SIGIAN_TARGET_SIDES.ENEMY) return engine.getOpponentSide(actingSide);
    return actingSide;
  }

  function targetSides(engine, actingSide, sideRef) {
    if (sideRef === A.SIGIAN_TARGET_SIDES.BOTH) return ["player", "enemy"];
    return [sideValue(engine, actingSide, sideRef)];
  }

  function catalogSignature(cards) {
    return JSON.stringify((cards || []).map(card => [
      card.id,
      card.school,
      card.type,
      card.level,
      card.cost,
      card.attack,
      card.health,
      card.text,
      card.keyword
    ]));
  }

  function formulaCatalogForEngine(engine) {
    if (!engine || typeof A.buildSigianFormulaCatalog !== "function") return null;
    if (experimentalEngines.has(engine)) {
      const handle = experimentalEngines.get(engine), record = experimentalRecord(handle), hybrid = hybridCapabilities.get(handle);
      const formulas = hybrid ? [...hybrid.selection.newIds.map(id => cloneRuntime(record.byId[id].formula)), ...Object.values(hybrid.formulas).map(cloneRuntime)]
        : Object.values(record.byId).map(entry => cloneRuntime(entry.formula));
      return { formulas, byId: Object.fromEntries(formulas.map(formula => [formula.id, formula])),
        experimental: true, manifest: A.getSigianExperimentalManifestReference(handle) };
    }
    const cards = engine.cards || [];
    const signature = catalogSignature(cards);
    const cached = engine.__sigianFormulaCatalog;
    if (cached?.signature === signature) return cached.catalog;

    const catalog = A.buildSigianFormulaCatalog(cards);
    Object.defineProperty(engine, "__sigianFormulaCatalog", {
      configurable: true,
      enumerable: false,
      writable: true,
      value: { signature, catalog }
    });
    return catalog;
  }

  function formulaFor(engine, source) {
    const id = typeof source === "string" ? source : source?.id;
    if (!id) return null;
    if (experimentalEngines.has(engine)) return A.getSigianExperimentalFormula(engine, id);
    if (String(id).startsWith(experimentalPrefix)) experimentalError("context-required");
    const override = engine?.__sigianFormulaOverrides?.[id];
    return override || formulaCatalogForEngine(engine)?.byId?.[id] || null;
  }

  function sigilsFor(engine, source, options = {}) {
    if (effectsInactive(source)) return [];
    const formula = formulaFor(engine, source);
    if (!formula) return [];
    return [...formula.sigils, ...runtimeSigilsFor(source)].filter(sigil => {
      if (options.trigger && sigil.trigger !== options.trigger) return false;
      if (options.effect && sigil.effect !== options.effect) return false;
      return true;
    });
  }

  function runtimeSigilsFor(source) {
    if (effectsInactive(source)) return [];
    return [...(source?.sigianRuntimeComponents?.appliedSigils || [])].sort((a, b) => a.ordinal - b.ordinal).flatMap(entry =>
      entry.execution === "active" && A.validateSigianRuntimeExecutable?.(entry) ? entry.compiled.sigils : []);
  }

  function effectsInactive(source) {
    return Boolean(source?.sigianControlStates?.silence || source?.sigianControlStates?.neutralization);
  }
  A.sigianEffectsInactive = effectsInactive;

  function resolveOperand(engine, actingSide, operand) {
    if (!operand || typeof operand !== "object") return Number(operand || 0);
    if (Object.prototype.hasOwnProperty.call(operand, "value")) return Number(operand.value || 0);
    if (operand.kind === A.SIGIAN_TARGET_KINDS.POWER) {
      const side = sideValue(engine, actingSide, operand.side);
      return Number(engine.getFighter(side).power?.[operand.school] || 0);
    }
    return 0;
  }

  function conditionPasses(engine, actingSide, sigil) {
    const condition = conditionOf(sigil);
    if (!condition) return true;
    const left = resolveOperand(engine, actingSide, condition.left);
    const right = resolveOperand(engine, actingSide, condition.right);
    switch (condition.op) {
      case "lt": return left < right;
      case "lte": return left <= right;
      case "gt": return left > right;
      case "gte": return left >= right;
      case "eq": return left === right;
      case "neq": return left !== right;
      default: throw new Error(`Sigillo ${sigil.id}: operatore condizione non supportato ${condition.op}.`);
    }
  }

  function strongestByHealth(engine, side) {
    let best = null;
    engine.getFighter(side).board.forEach((unit, slot) => {
      if (!unit || unit.currentHealth <= 0) return;
      if (!best || unit.currentHealth > best.unit.currentHealth) best = { unit, slot };
    });
    return best;
  }

  function strongestByAttack(engine, side, excludedSlots) {
    let best = null;
    engine.getFighter(side).board.forEach((unit, slot) => {
      if (!unit || unit.currentHealth <= 0 || excludedSlots?.has(slot)) return;
      const attack = typeof A.astralCombatAttack === "function"
        ? A.astralCombatAttack(engine, side, unit)
        : Number(unit.attack || 0);
      if (!best || attack > best.attack) best = { unit, slot, attack };
    });
    return best;
  }

  function scaleAmount(engine, actingSide, formula, sigil, context = {}) {
    const scale = scaleOf(sigil);
    if (!scale) return 0;
    switch (scale.mode) {
      case A.SIGIAN_SCALE_MODES.CONSTANT: {
        const value = Number(scale.value);
        if (!Number.isFinite(value)) throw new Error(`Sigillo ${sigil.id}: valore costante non valido.`);
        return Math.trunc(value);
      }
      case A.SIGIAN_SCALE_MODES.SOURCE_POWER: {
        const school = scale.school || formula.school;
        const power = Number(engine.getFighter(actingSide).power?.[school] || 0);
        const numerator = Number(scale.numerator ?? 1);
        const denominator = Number(scale.denominator ?? 1) || 1;
        let amount = Math.trunc((power * numerator) / denominator) + Math.trunc(Number(scale.offset || 0));
        if (Number.isFinite(Number(scale.min))) amount = Math.max(Number(scale.min), amount);
        return Math.trunc(amount);
      }
      case A.SIGIAN_SCALE_MODES.TARGET_ATTACK:
        return Math.max(0, Math.trunc(typeof A.astralEffectiveAttack === "function"
          ? A.astralEffectiveAttack(engine, context.targetSide, context.target)
          : Number(context.target?.attack || 0)));
      case A.SIGIAN_SCALE_MODES.CREATURE_COUNT: {
        const refs = Array.isArray(scale.sides) ? scale.sides : [A.SIGIAN_TARGET_SIDES.BOTH];
        const sides = refs.flatMap(ref => targetSides(engine, actingSide, ref));
        const uniqueSides = [...new Set(sides)];
        const count = uniqueSides.reduce((sum, targetSide) => (
          sum + engine.getFighter(targetSide).board.filter(Boolean).length
        ), 0);
        return Math.trunc(count * Number(scale.multiplier || 1));
      }
      case A.SIGIAN_SCALE_MODES.DAMAGE_DEALT: {
        const numerator = Number(scale.numerator ?? 1);
        const denominator = Number(scale.denominator ?? 1) || 1;
        return Math.trunc((Number(context.damageDealt || 0) * numerator) / denominator);
      }
      case A.SIGIAN_SCALE_MODES.FULL_HEALTH:
        if (context.target) {
          return Math.max(0, Number(context.target.health || 0) - Number(context.target.currentHealth || 0));
        }
        return 0;
      default:
        throw new Error(`Sigillo ${sigil.id}: scaling non supportato ${scale.mode}.`);
    }
  }

  function sourceOptions(formula, source) {
    return {
      sourceKind: formula.type === "spell" ? "spell" : "effect",
      sourceCard: A.materializeLegacyCardFromFormula(formula),
      ...(source && source.type === "creature" ? { sourceUnit: source } : {}),
      reason: formula.id
    };
  }

  function healHero(engine, side, amount, reason, events) {
    const fighter = engine.getFighter(side);
    const before = A.isSigianGrimorio65Engine(engine) ? Number(fighter.hp) : Math.max(0, Number(fighter.hp || 0));
    fighter.hp = before + Math.max(0, Math.trunc(amount || 0));
    const healed = fighter.hp - before;
    if (healed > 0) events?.push({ type: "astralHealHero", side, amount: healed, reason, hp: fighter.hp });
    return healed;
  }

  function healUnit(unit, amount, events, details = {}) {
    if (!unit || unit.currentHealth <= 0) return 0;
    const before = Math.max(0, Number(unit.currentHealth || 0));
    const max = Math.max(before, Number(unit.health || before));
    unit.currentHealth = Math.min(max, before + Math.max(0, Math.trunc(amount || 0)));
    const healed = unit.currentHealth - before;
    if (healed > 0) events?.push({
      type: "astralUnitHeal",
      side: details.side,
      slot: details.slot,
      cardId: unit.id,
      instanceId: unit.instanceId,
      amount: healed,
      health: unit.currentHealth,
      reason: details.reason || unit.id
    });
    return healed;
  }

  function changePower(engine, side, school, delta, reason, events) {
    const fighter = engine.getFighter(side);
    const before = Number(fighter.power[school] || 0);
    fighter.power[school] = Math.max(0, Math.min(engine.rules.maxPower, before + Math.trunc(delta || 0)));
    const applied = fighter.power[school] - before;
    if (applied !== 0) events?.push({
      type: "astralPowerChange",
      side,
      school,
      delta: applied,
      value: fighter.power[school],
      reason
    });
    return applied;
  }

  function changeAllPowers(engine, side, delta, reason, events) {
    const amount = Math.abs(Math.trunc(delta || 0));
    const target = engine.getFighter(side);
    const changes = {};
    A.SCHOOLS.forEach(school => {
      const before = Number(target.power[school.id] || 0);
      target.power[school.id] = Math.max(0, Math.min(engine.rules.maxPower, before + Math.trunc(delta || 0)));
      changes[school.id] = target.power[school.id] - before;
    });
    if (delta < 0) {
      events?.push({ type: "astralPowerReduction", side, amount, changes, reason });
    } else {
      A.SCHOOLS.forEach(school => {
        const applied = changes[school.id];
        if (applied !== 0) events?.push({
          type: "astralPowerChange",
          side,
          school: school.id,
          delta: applied,
          value: target.power[school.id],
          reason
        });
      });
    }
  }

  function applyGrowthModifier(engine, actingSide, source, sigil) {
    const target = targetOf(sigil);
    const delta = scaleAmount(engine, actingSide, formulaFor(engine, source), sigil);
    if (!target || !delta || !source) return;
    const sides = targetSides(engine, actingSide, target.side);
    const schools = target.kind === A.SIGIAN_TARGET_KINDS.POWERS
      ? A.SCHOOLS.map(school => school.id)
      : [target.school];
    source.astralPowerModifiers = source.astralPowerModifiers || [];
    sides.forEach(targetSide => {
      schools.forEach(school => {
        if (!school) return;
        engine.getFighter(targetSide).powerGain[school] += delta;
        source.astralPowerModifiers.push({ targetSide, school, delta });
      });
    });
  }

  function executeSigil(engine, actingSide, formula, sigil, context, events) {
    if (!conditionPasses(engine, actingSide, sigil)) return { executed: false };
    const target = targetOf(sigil);
    const source = context?.source || null;
    const options = sourceOptions(formula, source);
    const targetSideList = target ? targetSides(engine, actingSide, target.side) : [];

    switch (sigil.effect) {
      case A.SIGIAN_EFFECTS.DEATH_CURSE: {
        const [ref] = context.targets || [];
        if (!A.isSigianGrimorio65Engine(engine) || ref?.side !== engine.getOpponentSide(actingSide)) {
          experimentalError("invalid-curse-target");
        }
        A.applySigianDeathCurse(engine, ref);
        return { executed: true };
      }
      case A.SIGIAN_EFFECTS.SWAP_CREATURES: {
        const result = engine.swapCreatures(actingSide, source, context.targets);
        if (result.ok) events.push(result.event);
        return { executed: result.ok };
      }
      case A.SIGIAN_EFFECTS.MOVE_FIRST_FREE_LANE: {
        const fromSlot = engine.getFighter(actingSide).board.indexOf(source);
        if (fromSlot < 0 || source.currentHealth <= 0) return { executed: false };
        const opposite = engine.getFighter(engine.getOpponentSide(actingSide)).board[fromSlot];
        if (!opposite || opposite.currentHealth <= 0) return { executed: false };
        const toSlot = engine.getFullyFreeLanes()[0];
        if (toSlot === undefined) return { executed: false };
        const movement = engine.moveUnitToFreeLane(actingSide, fromSlot, toSlot);
        if (movement.ok) events.push({ ...movement.event, reason: "before-attack" });
        return { executed: movement.ok };
      }
      case A.SIGIAN_EFFECTS.DAMAGE: {
        if (!target) throw new Error(`Sigillo ${sigil.id}: target danno mancante.`);
        for (const targetSide of targetSideList) {
          if (target.kind === A.SIGIAN_TARGET_KINDS.HERO) {
            const amount = scaleAmount(engine, actingSide, formula, sigil, { ...context, targetSide });
            A.astralApplyHeroDamage(engine, actingSide, targetSide, amount, options, events);
          } else if (target.kind === A.SIGIAN_TARGET_KINDS.CREATURES) {
            engine.getFighter(targetSide).board.forEach((unit, slot) => {
              if (!unit) return;
              const amount = scaleAmount(engine, actingSide, formula, sigil, { ...context, target: unit, targetSide, slot });
              A.astralApplyUnitDamage(engine, actingSide, targetSide, slot, amount, options, events);
            });
          } else if (target.kind === A.SIGIAN_TARGET_KINDS.CREATURE) {
            const selected = target.selector === "strongest-attack"
              ? strongestByAttack(engine, targetSide)
              : strongestByHealth(engine, targetSide);
            if (selected) {
              const amount = scaleAmount(engine, actingSide, formula, sigil, { ...context, target: selected.unit, targetSide, slot: selected.slot });
              A.astralApplyUnitDamage(engine, actingSide, targetSide, selected.slot, amount, options, events);
            }
          } else if (target.kind === A.SIGIAN_TARGET_KINDS.EVENT_SOURCE) {
            const eventSource = context?.eventSourceUnit;
            const eventSourceSide = context?.eventSourceSide || targetSide;
            if (!eventSource || eventSource.currentHealth <= 0) continue;
            const eventSourceSlot = Number.isInteger(context?.eventSourceSlot)
              ? context.eventSourceSlot
              : engine.getFighter(eventSourceSide).board.indexOf(eventSource);
            if (eventSourceSlot < 0) continue;
            const amount = scaleAmount(engine, actingSide, formula, sigil, {
              ...context,
              target: eventSource,
              targetSide: eventSourceSide,
              slot: eventSourceSlot
            });
            A.astralApplyUnitDamage(engine, actingSide, eventSourceSide, eventSourceSlot, amount, {
              ...options,
              suppressRetaliation: true
            }, events);
          }
        }
        return { executed: true };
      }

      case A.SIGIAN_EFFECTS.HEAL: {
        if (!target) throw new Error(`Sigillo ${sigil.id}: target cura mancante.`);
        for (const targetSide of targetSideList) {
          if (target.kind === A.SIGIAN_TARGET_KINDS.HERO) {
            const amount = scaleAmount(engine, actingSide, formula, sigil, { ...context, targetSide });
            healHero(engine, targetSide, amount, configOf(sigil).reason || formula.id, events);
          } else if (target.kind === A.SIGIAN_TARGET_KINDS.CREATURES) {
            engine.getFighter(targetSide).board.forEach((unit, slot) => {
              if (!unit) return;
              const amount = scaleAmount(engine, actingSide, formula, sigil, { ...context, target: unit, targetSide, slot });
              healUnit(unit, amount, events, { side: targetSide, slot, reason: configOf(sigil).reason || formula.id });
            });
          } else if (target.kind === A.SIGIAN_TARGET_KINDS.SOURCE && source) {
            const slot = engine.getFighter(actingSide).board.indexOf(source);
            const amount = scaleAmount(engine, actingSide, formula, sigil, { ...context, target: source, targetSide: actingSide, slot });
            healUnit(source, amount, events, { side: actingSide, slot, reason: configOf(sigil).reason || formula.id });
          }
        }
        return { executed: true };
      }

      case A.SIGIAN_EFFECTS.POWER: {
        if (!target) throw new Error(`Sigillo ${sigil.id}: target Potere mancante.`);
        const amount = scaleAmount(engine, actingSide, formula, sigil, context);
        for (const targetSide of targetSideList) {
          const cfg = configOf(sigil);
          if (cfg.eventType === "astralDeathKeeper") {
            const fighter = engine.getFighter(targetSide);
            const before = Number(fighter.power[target.school] || 0);
            fighter.power[target.school] = Math.min(engine.rules.maxPower, before + amount);
            const applied = fighter.power[target.school] - before;
            if (applied > 0) events?.push({ type: "astralDeathKeeper", side: targetSide, amount: applied, deadId: context.deadUnit?.id });
          } else {
            let school = target.school;
            if (cfg.tributeFallback && Number(engine.getFighter(targetSide).power[school] || 0) === 0) {
              const eligible = A.SCHOOLS.map(entry => entry.id).filter(id =>
                id !== school && engine.getFighter(targetSide).power[id] > 0);
              if (!eligible.length) continue;
              const rng = A.createRng(JSON.stringify([
                engine.state.seed, engine.state.round, engine.state.turnCounters[targetSide], targetSide, formula.id
              ]));
              school = eligible[rng.int(eligible.length)];
            }
            changePower(engine, targetSide, school, amount, formula.id, events);
          }
        }
        return { executed: true };
      }

      case A.SIGIAN_EFFECTS.POWER_ALL: {
        const amount = scaleAmount(engine, actingSide, formula, sigil, context);
        for (const targetSide of targetSideList) changeAllPowers(engine, targetSide, amount, formula.id, events);
        return { executed: true };
      }

      case A.SIGIAN_EFFECTS.POWER_GROWTH:
        applyGrowthModifier(engine, actingSide, source, sigil);
        return { executed: true };

      case A.SIGIAN_EFFECTS.DESTROY:
        for (const targetSide of targetSideList) {
          if (target.kind === A.SIGIAN_TARGET_KINDS.CREATURES) {
            engine.getFighter(targetSide).board.forEach(unit => {
              if (unit) unit.currentHealth = 0;
            });
          } else if (target.kind === A.SIGIAN_TARGET_KINDS.CREATURE) {
            const selected = target.selector === "strongest-attack"
              ? strongestByAttack(engine, targetSide)
              : strongestByHealth(engine, targetSide);
            if (selected) selected.unit.currentHealth = 0;
          }
        }
        return { executed: true };

      case A.SIGIAN_EFFECTS.DRAIN: {
        const targetSide = targetSideList[0];
        const amount = scaleAmount(engine, actingSide, formula, sigil, context);
        const dealt = A.astralApplyHeroDamage(engine, actingSide, targetSide, amount, options, events);
        healHero(engine, actingSide, dealt, formula.id, events);
        return { executed: true, damageDealt: dealt };
      }

      case A.SIGIAN_EFFECTS.FORCE_ATTACK: {
        const targetSide = targetSideList[0];
        const used = new Set();
        const count = Math.max(0, Math.trunc(Number(target?.count || 1)));
        for (let index = 0; index < count; index += 1) {
          const attacker = strongestByAttack(engine, targetSide, used);
          if (!attacker) break;
          used.add(attacker.slot);
          A.astralApplyHeroDamage(engine, targetSide, targetSide, attacker.attack, {
            sourceKind: "creature",
            sourceUnit: attacker.unit,
            reason: formula.id
          }, events);
        }
        return { executed: true };
      }

      case A.SIGIAN_EFFECTS.EMIT: {
        const cfg = configOf(sigil);
        const event = { type: cfg.type };
        Object.entries(cfg.values || {}).forEach(([key, descriptor]) => {
          if (descriptor?.literal === "acting-side") event[key] = actingSide;
          else if (descriptor?.kind === A.SIGIAN_TARGET_KINDS.POWER) {
            const targetSide = sideValue(engine, actingSide, descriptor.side);
            event[key] = engine.getFighter(targetSide).power?.[descriptor.school] || 0;
          }
        });
        events?.push(event);
        return { executed: true };
      }

      default:
        return { executed: false };
    }
  }

  function resolutionDamageHits(engine, actingSide, formula, sigil, context) {
    if (!conditionPasses(engine, actingSide, sigil)) return [];
    const target = targetOf(sigil), source = context?.source;
    const hits = [];
    for (const side of targetSides(engine, actingSide, target.side)) {
      let targets = [];
      if (target.kind === A.SIGIAN_TARGET_KINDS.HERO) targets = [{ kind: "hero", targetSide: side }];
      else if (target.kind === A.SIGIAN_TARGET_KINDS.CREATURES) targets = engine.state[side].board.flatMap((unit, slot) => unit && unit.currentHealth > 0 ? [{ kind: "creature", targetSide: side, slot, instanceId: unit.instanceId }] : []);
      else if (target.kind === A.SIGIAN_TARGET_KINDS.CREATURE) {
        const selected = target.selector === "strongest-attack" ? strongestByAttack(engine, side) : strongestByHealth(engine, side);
        if (selected) targets = [{ kind: "creature", targetSide: side, slot: selected.slot, instanceId: selected.unit.instanceId }];
      } else if (target.kind === A.SIGIAN_TARGET_KINDS.EVENT_SOURCE && context.eventSourceUnit?.currentHealth > 0) {
        const eventSide = context.eventSourceSide;
        const slot = engine.state[eventSide].board.indexOf(context.eventSourceUnit);
        if (slot >= 0) targets = [{ kind: "creature", targetSide: eventSide, slot, instanceId: context.eventSourceUnit.instanceId }];
      }
      for (const hit of targets) hits.push({ ...hit, amount: scaleAmount(engine, actingSide, formula, sigil, { ...context,
        target: hit.kind === "creature" ? engine.state[hit.targetSide].board[hit.slot] : null, targetSide: hit.targetSide, slot: hit.slot }),
        options: { ...sourceOptions(formula, source), ...(target.kind === A.SIGIAN_TARGET_KINDS.EVENT_SOURCE ? { suppressRetaliation: true } : {}) } });
    }
    return hits;
  }
  function executeResolutionTrigger(engine, side, formula, trigger, context, events, resumeAt = 0) {
    const recipe = experimentalRecord(experimentalEngines.get(engine)).manifest.definitions.find(entry => entry.recipe.id === formula.id)?.recipe;
    const groups = new Map();
    for (const component of recipe?.sigils || []) if (component.sigilId === "wave") {
      // Compiler technicalSigil identity is a checked contract, not card-ID inference.
      const ids = [
        ...(((component.modifiers || []).some(modifier => modifier.id.startsWith("constraint-friendly-fire")) || A.supportsSigianPersonalFriendlyFire(recipe)) ? [`${component.slotId}:friendly-creatures`] : []),
        `${component.slotId}:enemy-creatures`, ...(component.config.scope === "front" ? [`${component.slotId}:enemy-hero`] : [])];
      const compiled = formula.sigils.filter(sigil => ids.includes(sigil.id));
      if (compiled.length !== ids.length || compiled.some((sigil, i) => sigil.id !== ids[i] || sigil.effect !== A.SIGIAN_EFFECTS.DAMAGE)) experimentalError("incompatible-wave-resolution-plan");
      const members = compiled.filter(sigil => sigil.trigger === trigger);
      for (const member of members) groups.set(member.id, members);
    }
    const sequence = [...formula.sigils, ...runtimeSigilsFor(context.source)].filter(s => s.trigger === trigger);
    const done = new Set(sequence.slice(0, resumeAt).map(s => s.id));
    for (const sigil of sequence.slice(resumeAt)) {
      if (done.has(sigil.id)) continue;
      if (sigil.effect === A.SIGIAN_EFFECTS.DAMAGE) {
        const members = groups.get(sigil.id) || [sigil];
        members.forEach(s => done.add(s.id));
        const hits = members.flatMap(s => resolutionDamageHits(engine, side, formula, s, context));
        A.sigianApplyDamageImpact(engine, side, hits, events);
        const pending = resolutionContexts.get(engine);
        const next = sequence.indexOf(sigil) + members.length;
        if (pending && next < sequence.length) {
          pending.continuations.push(() => executeResolutionTrigger(engine, side, formula, trigger, context, events, next));
          return events;
        }
      } else {
        executeSigil(engine, side, formula, sigil, context, events);
        A.sigianCleanupResolutionDeaths(engine, events, side);
        const pending = resolutionContexts.get(engine);
        const next = sequence.indexOf(sigil) + 1;
        if (pending && next < sequence.length) {
          pending.continuations.push(() => executeResolutionTrigger(engine, side, formula, trigger, context, events, next));
          return events;
        }
      }
    }
    return events;
  }
  function executeTrigger(engine, actingSide, formula, trigger, context = {}, events = []) {
    if (effectsInactive(context.source)) return events;
    if (A.isSigianGrimorio65Engine(engine)) return executeResolutionTrigger(engine, actingSide, formula, trigger, context, events);
    const personalFriendlyFire = trigger === "onPlay" && A.supportsSigianPersonalFriendlyFire(context.source?.formulaRecipe);
    for (const sigil of formula.sigils.filter(item => item.trigger === trigger)) {
      if (personalFriendlyFire && sigil.effect === A.SIGIAN_EFFECTS.POWER_ALL) {
        A.astralCleanupDeaths(engine, events, actingSide);
      }
      executeSigil(engine, actingSide, formula, sigil, context, events);
    }
    // Native trigger order is unchanged; additional declarations follow ordinal order.
    runtimeSigilsFor(context.source).filter(sigil => sigil.trigger === trigger)
      .forEach(sigil => executeSigil(engine, actingSide, formula, sigil, context, events));
    return events;
  }

  function applyAstralNets(engine, side, source, events) {
    const enemySide = engine.getOpponentSide(side);
    if (!engine.getFighter(enemySide).passives?.includes("astral_nets")) return;
    const slot = engine.getFighter(side).board.indexOf(source);
    A.astralApplyUnitDamage(engine, enemySide, side, slot, 3, {
      sourceKind: "effect",
      reason: "astral_nets"
    }, events);
    events?.push({ type: "astralNets", sourceSide: enemySide, targetSide: side, targetId: source.id, amount: 3 });
  }

  A.executeSigianFormula = function executeSigianFormula(engine, side, formula, options = {}) {
    A.assertSigianGameplayExecution(engine);
    if (!engine || !["player", "enemy"].includes(side)) throw new Error("Esecuzione Formula: engine o lato non valido.");
    if (experimentalEngines.has(engine)) {
      const authorized = A.getSigianExperimentalFormula(engine, formula?.id);
      if (canonicalJson(formula) !== canonicalJson(authorized)) experimentalError("unauthorized-compiled-definition");
    } else if (String(formula?.id || "").startsWith(experimentalPrefix)) experimentalError("context-required");
    if (formula?.source?.mode !== A.SIGIAN_MIGRATION_MODES.NATIVE) throw new Error(`Formula ${formula?.id || "senza-id"} non nativa.`);
    const validation = A.validateFormula(formula);
    if (!validation.valid) throw new Error(`Formula ${formula.id} non valida: ${validation.errors.join("; ")}`);

    const trigger = options.trigger || (formula.type === "creature" ? "onSummon" : "onPlay");
    const source = options.source || A.materializeLegacyCardFromFormula(formula);
    const events = [];

    if (trigger === "onSummon" && source?.type === "creature") {
      source.health = Number(source.health || source.hp || 1);
      source.currentHealth = Number(source.currentHealth ?? source.health);
      source.astralPowerModifiers = [];
      if (A.isSigianGrimorio65Engine(engine) && hasResolutionTrait(engine, source, "prevent-destruction-v1")) source.sigianSouls = Math.min(3, Math.floor((engine.state.sigianDeathCount || 0) / 3));
      executeTrigger(engine, side, formula, "whileAlive", { source }, events);
      applyAstralNets(engine, side, source, events);
    }

    executeTrigger(engine, side, formula, trigger, { source, targets: options.targets }, events);

    if (["onSummon", "onPlay"].includes(trigger) && typeof A.astralCleanupDeaths === "function") {
      A.astralCleanupDeaths(engine, events, side);
    }
    return { events };
  };

  function cloneRuntime(value) {
    if (typeof A.deepClone === "function") return A.deepClone(value);
    return JSON.parse(JSON.stringify(value));
  }

  let originalInventoryRuntimeCatalog = null;

  function getOriginalInventoryRuntimeCatalog() {
    if (originalInventoryRuntimeCatalog) return originalInventoryRuntimeCatalog;
    if (typeof A.buildSigianFormulaCatalog !== "function") return null;
    const cards = A.RAW_CARD_SETS?.["astral-original"] || [];
    originalInventoryRuntimeCatalog = A.buildSigianFormulaCatalog(cards);
    return originalInventoryRuntimeCatalog;
  }

  A.resolveSigianFormulaInstanceRuntime = function resolveSigianFormulaInstanceRuntime(formulaInstanceId) {
    const requested = String(formulaInstanceId || "").trim();
    const normalized = typeof A.normalizeSigianGrimoireFormulaInstanceId === "function"
      ? A.normalizeSigianGrimoireFormulaInstanceId(requested)
      : requested;
    const blockers = [];
    const instance = normalized ? A.getSigianFormulaInstance?.(normalized) || null : null;
    if (!instance) {
      blockers.push("formula-instance-missing");
      return {
        formulaInstanceId:normalized,
        lifecycleState:null,
        playable:false,
        blockers,
        instance:null,
        composition:null,
        evaluation:null,
        formula:null,
        card:null
      };
    }

    if (instance.lifecycleState !== "SEALED") blockers.push("formula-not-sealed");

    const persisted = A.getSigianFormulaComposition?.(instance.formulaInstanceId, { allowCanonicalFallback:false }) || null;
    const isUntouchedOriginal = Boolean(instance.sourceCardId && !persisted);

    if (isUntouchedOriginal) {
      const formula = getOriginalInventoryRuntimeCatalog()?.byId?.[instance.sourceCardId] || null;
      if (!formula) blockers.push("formula-runtime-catalog-missing");
      const card = formula && !blockers.length ? A.materializeLegacyCardFromFormula?.(formula) || null : null;
      return {
        formulaInstanceId:instance.formulaInstanceId,
        lifecycleState:instance.lifecycleState,
        playable:blockers.length === 0,
        blockers,
        instance:cloneRuntime(instance),
        composition:null,
        evaluation:null,
        formula:formula && !blockers.length ? cloneRuntime(formula) : null,
        card:card && !blockers.length ? { ...cloneRuntime(card), formulaInstanceId:instance.formulaInstanceId } : null,
        source:"standard-runtime"
      };
    }

    if (!persisted?.composition) blockers.push("formula-composition-missing");
    const evaluation = persisted?.evaluation || null;
    if (!evaluation
      || String(evaluation.status || "") !== "production"
      || !Number.isInteger(Math.trunc(Number(evaluation.minimumLevel)))
      || Math.trunc(Number(evaluation.minimumLevel)) < 1) {
      blockers.push("production-evaluation-required");
    }
    const allowPersonalTribute = supportsSigianTributeSpell(persisted?.composition);
    const allowPersonalFriendlyWave = A.supportsSigianFriendlyWaveSpell(persisted?.composition);
    const allowPersonalFriendlyFire = A.supportsSigianPersonalFriendlyFire(persisted?.composition);
    const allowPersonalDamageThreshold = A.supportsSigianPersonalDamageThreshold(persisted?.composition);
    const allowPersonalErosion = A.supportsSigianPersonalErosion(persisted?.composition);
    if (persisted?.composition?.constraint && !allowPersonalTribute && !allowPersonalFriendlyWave && !allowPersonalFriendlyFire
      && !allowPersonalDamageThreshold && !allowPersonalErosion) blockers.push("global-constraint-runtime-pending");
    if (typeof A.compileFormulaRecipe !== "function" || typeof A.materializeLegacyCardFromFormula !== "function") {
      blockers.push("formula-runtime-compiler-unavailable");
    }

    let formula = null;
    let card = null;
    if (!blockers.length) {
      try {
        const recipe = cloneRuntime(persisted.composition);
        recipe.id = instance.formulaInstanceId;
        formula = A.compileFormulaRecipe(recipe, {
          level:Math.trunc(Number(evaluation.minimumLevel)),
          set:"sigian-inventory",
          allowPersonalTribute,
          allowPersonalFriendlyWave,
          allowPersonalFriendlyFire,
          allowPersonalDamageThreshold,
          allowPersonalErosion
        });
        card = A.materializeLegacyCardFromFormula(formula);
        card.formulaInstanceId = instance.formulaInstanceId;
        card.formulaRecipe = cloneRuntime(persisted.composition);
        card.formulaEvaluation = cloneRuntime(evaluation);
      } catch (error) {
        blockers.push("formula-runtime-compile-failed");
        return {
          formulaInstanceId:instance.formulaInstanceId,
          lifecycleState:instance.lifecycleState,
          playable:false,
          blockers,
          error:String(error?.message || error || ""),
          instance:cloneRuntime(instance),
          composition:persisted?.composition ? cloneRuntime(persisted.composition) : null,
          evaluation:evaluation ? cloneRuntime(evaluation) : null,
          formula:null,
          card:null,
          source:"persistent"
        };
      }
    }

    return {
      formulaInstanceId:instance.formulaInstanceId,
      lifecycleState:instance.lifecycleState,
      playable:blockers.length === 0,
      blockers:[...new Set(blockers)],
      instance:cloneRuntime(instance),
      composition:persisted?.composition ? cloneRuntime(persisted.composition) : null,
      evaluation:evaluation ? cloneRuntime(evaluation) : null,
      formula:formula ? cloneRuntime(formula) : null,
      card:card ? cloneRuntime(card) : null,
      source:"persistent"
    };
  };

  function standardGrimoireRuntime(grimoire) {
    const cards = A.RAW_CARD_SETS?.["astral-original"] || [];
    const catalog = getOriginalInventoryRuntimeCatalog();
    const entries = cards.map(card => {
      const formula = catalog?.byId?.[card.id] || null;
      const materialized = formula ? A.materializeLegacyCardFromFormula?.(formula) || null : null;
      return {
        formulaInstanceId:`owned:${card.id}`,
        lifecycleState:"SEALED",
        playable:Boolean(formula && materialized),
        blockers:formula && materialized ? [] : ["formula-runtime-catalog-missing"],
        instance:{
          formulaInstanceId:`owned:${card.id}`,
          recipeId:card.id,
          sourceCardId:card.id,
          lifecycleState:"SEALED"
        },
        composition:null,
        evaluation:null,
        formula:formula ? cloneRuntime(formula) : null,
        card:materialized ? { ...cloneRuntime(materialized), formulaInstanceId:`owned:${card.id}` } : null,
        source:"standard-runtime"
      };
    });
    const playableEntries = entries.filter(entry => entry.playable && entry.formula && entry.card);
    const blockers = entries.flatMap(entry =>
      (entry.blockers || []).map(code => ({ formulaInstanceId:entry.formulaInstanceId, code }))
    );
    return {
      grimoire:cloneRuntime(grimoire),
      entries,
      playableEntries,
      cards:playableEntries.map(entry => cloneRuntime(entry.card)),
      formulas:playableEntries.map(entry => cloneRuntime(entry.formula)),
      blockers,
      ready:blockers.length === 0 && playableEntries.length === cards.length
    };
  }

  A.materializeSigianGrimoireForRuntime = function materializeSigianGrimoireForRuntime(grimoireId) {
    const grimoire = A.getSigianGrimoire?.(grimoireId) || null;
    if (!grimoire) {
      return {
        grimoire:null,
        entries:[],
        playableEntries:[],
        cards:[],
        formulas:[],
        blockers:["grimoire-missing"],
        ready:false
      };
    }

    if (grimoire.kind === "STANDARD") return standardGrimoireRuntime(grimoire);

    const entries = (grimoire.formulaIds || []).map(A.resolveSigianFormulaInstanceRuntime);
    const playableEntries = entries.filter(entry => entry.playable && entry.formula && entry.card);
    const blockers = entries.flatMap(entry =>
      (entry.blockers || []).map(code => ({ formulaInstanceId:entry.formulaInstanceId, code }))
    );
    return {
      grimoire:cloneRuntime(grimoire),
      entries,
      playableEntries,
      cards:playableEntries.map(entry => cloneRuntime(entry.card)),
      formulas:playableEntries.map(entry => cloneRuntime(entry.formula)),
      blockers,
      ready:blockers.length === 0
    };
  };

  // Prepare an explicit local admission before constructing the engine.
  A.prepareSigianPersonalGrimoireR2R3 = async function (grimoireId, { legacyIds = [] } = {}) {
    const runtime = A.materializeSigianGrimoireForRuntime(grimoireId);
    if (!runtime.ready || !runtime.entries.length || runtime.grimoire.kind === "STANDARD") {
      experimentalError("personal-grimoire-not-ready");
    }
    const selectedLegacyIds = cloneRuntime(legacyIds);
    const entries = runtime.entries.map((entry, index) => {
      if (entry.source !== "persistent" || entry.lifecycleState !== "SEALED") experimentalError("personal-grimoire-sealed-composition-required");
      const certified = A.getSigianForgeProductionEvaluation(entry.composition);
      const { minimumLevel, arcaneValue, evaluatorId } = entry.evaluation;
      if (!Number.isSafeInteger(minimumLevel) || minimumLevel < 1 || certified.minimumLevel !== minimumLevel
        || certified.arcaneValue !== arcaneValue || certified.evaluatorId !== evaluatorId) {
        experimentalError("personal-grimoire-evaluation-mismatch");
      }
      return {
        version:1,
        localCost:{ amount:minimumLevel, approvalRef:"forge-production:" + evaluatorId },
        recipe:{ ...entry.composition, id:"formula-" + (index + 1), metadata:{} }
      };
    });
    const data = canonicalJson({ grimoireId:runtime.grimoire.id, formulaIds:runtime.grimoire.formulaIds,
      entries, legacyIds:selectedLegacyIds });
    const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(data));
    const key = Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, "0")).join("");
    const id = "personal-" + key.slice(0, 48);
    const definitions = entries.map(entry => ({
      ...entry,
      recipe:{ ...entry.recipe, id:experimentalPrefix + id + ":" + entry.recipe.id }
    }));
    const manifest = {
      schemaVersion:2, id, version:1, runtimeVersion:2, scope:"local-only",
      localPolicy:{ schemaVersion:1, kind:"explicit-school-power-v1", effectPower:"before-payment",
        payment:"after-effects", modifiers:"none" },
      definitions
    };
    const candidate = compileExperimentalManifest(manifest);
    const personalCards = definitions.map(({ recipe }, index) => {
      const formula = candidate.byId[recipe.id].formula;
      if (canonicalJson(formula.sigils) !== canonicalJson(runtime.entries[index].formula.sigils)) {
        experimentalError("personal-grimoire-effect-mismatch");
      }
      return A.normalizeCard(A.materializeLegacyCardFromFormula(formula));
    });
    const gameplayProfile = A.getSigianExecutableGrimorio65Profile();
    const handle = A.registerSigianExperimentalManifest(manifest);
    const selection = selectedLegacyIds.length ? {
      schemaVersion:1, id:"dev-matchup", version:1, newIds:personalCards.map(card => card.id), legacyIds:selectedLegacyIds
    } : null;
    const experimentalContext = selection
      ? A.createSigianHybridGameplayContext(handle, gameplayProfile, selection)
      : A.createSigianGameplayContext(handle, gameplayProfile);
    const legacyCards = selectedLegacyIds.map(id => cloneRuntime(hybridCapabilities.get(experimentalContext).cards[id]));
    return { manifest:cloneRuntime(manifest), selection, personalCards, legacyCards, gameplayProfile, experimentalContext };
  };

  function schoolOrderIndex(schoolId) {
    const order = (A.SCHOOLS || []).map(item => item.id);
    const index = order.indexOf(schoolId);
    return index < 0 ? Number.MAX_SAFE_INTEGER : index;
  }

  function sortGrimoireCards(cards) {
    return [...cards].sort((left, right) => {
      const schoolDelta = schoolOrderIndex(left.school) - schoolOrderIndex(right.school);
      if (schoolDelta) return schoolDelta;
      const costDelta = Number(left.level || left.cost || 0) - Number(right.level || right.cost || 0);
      if (costDelta) return costDelta;
      return String(left.id || "").localeCompare(String(right.id || ""));
    });
  }

  function grimoireSelectionError(validation) {
    const codes = (validation?.blockers || []).map(item => item.code || item).filter(Boolean);
    const error = new Error(`Grimorio non pronto: ${codes.join(", ") || "configurazione non valida"}.`);
    error.code = "SIGIAN_GRIMOIRE_NOT_READY";
    error.blockers = cloneRuntime(validation?.blockers || []);
    return error;
  }

  A.generateSigianGrimoireDuelHands = function generateSigianGrimoireDuelHands(grimoireId, options = {}) {
    const grimoire = A.getSigianGrimoire?.(grimoireId) || null;
    if (!grimoire) throw grimoireSelectionError({ blockers:[{ code:"grimoire-missing" }] });
    if (grimoire.kind === "STANDARD") {
      return A.generateRecoveredAstralHands(A.RAW_CARD_SETS?.["astral-original"] || [], options);
    }

    const specializationsEnabled = Boolean(options.specializationsEnabled);
    const formativeSchoolId = String(options.formativeSchoolId || "").trim();
    const validation = A.validateSigianGrimoire?.(grimoire, {
      specializationsEnabled,
      formativeSchoolId,
      allowAnySpecializationSchool:options.allowAnySpecializationSchool === true
    });
    if (!validation?.ready) throw grimoireSelectionError(validation);

    const runtime = A.materializeSigianGrimoireForRuntime(grimoire.id);
    if (!runtime.ready) throw grimoireSelectionError({ blockers:runtime.blockers });

    const standardCards = A.RAW_CARD_SETS?.["astral-original"] || [];
    const seed = String(options.seed || "sigian-grimoire-duel");
    const distributionMode = ["arcane", "free", "mirror"].includes(options.distributionMode)
      ? options.distributionMode
      : "free";
    const templateOptions = {
      seed:`${seed}:sigian-shape`,
      mode:"duel",
      distributionMode:"free",
      enemyDifficulty:options.enemyDifficulty || "advanced",
      playerTalent:options.playerTalent,
      enemyTalent:options.enemyTalent,
      playerSpecialization:options.playerSpecialization,
      enemySpecialization:options.enemySpecialization,
      playerAbilities:options.playerAbilities || [],
      enemyAbilities:options.enemyAbilities || [],
      enemyGuaranteedFormulaId:options.enemyGuaranteedFormulaId || null,
      playerInitialPowers:options.playerInitialPowers,
      enemyInitialPowers:options.enemyInitialPowers,
      restrictedMode:options.restrictedMode,
      maxGenerationAttempts:options.maxGenerationAttempts
    };
    const template = A.generateRecoveredAstralHands(standardCards, templateOptions);
    const playerShape = (template.diagnostics || []).find(item => item.side === "player") || template.diagnostics?.[0] || null;
    const targetBySchool = playerShape?.bySchool || {};
    const baseFormulaCount = Number(A.SIGIAN_GRIMOIRE_BASE_FORMULA_COUNT || 20);
    const requestedCount = Object.values(targetBySchool).reduce((sum, value) => sum + Number(value || 0), 0);
    if (requestedCount !== baseFormulaCount) {
      throw grimoireSelectionError({ blockers:[{
        code:"base-distribution-count",
        expected:baseFormulaCount,
        actual:requestedCount
      }] });
    }

    const specializationFormulaId = specializationsEnabled
      ? String(grimoire.specializationFormulaId || "")
      : "";
    const rng = A.createRng(`${seed}:sigian-grimorio:${grimoire.id}`);
    const entriesBySchool = new Map();
    runtime.playableEntries.forEach(entry => {
      const school = entry.card?.school;
      if (!school) return;
      if (!entriesBySchool.has(school)) entriesBySchool.set(school, []);
      entriesBySchool.get(school).push(entry);
    });

    const selectedEntries = [];
    (grimoire.schoolIds || []).forEach(schoolId => {
      const needed = Number(targetBySchool[schoolId] || 0);
      const candidates = (entriesBySchool.get(schoolId) || []).filter(entry =>
        !specializationFormulaId || entry.formulaInstanceId !== specializationFormulaId
      );
      if (candidates.length < needed) {
        throw grimoireSelectionError({ blockers:[{
          code:"insufficient-school-pool",
          schoolId,
          expected:needed,
          actual:candidates.length
        }] });
      }
      selectedEntries.push(...rng.shuffle(candidates).slice(0, needed));
    });

    const baseCards = sortGrimoireCards(selectedEntries.map(entry => cloneRuntime(entry.card)));
    const baseFormulaIds = selectedEntries.map(entry => entry.formulaInstanceId);
    const finalPlayerCards = [...baseCards];
    let specializationEntry = null;
    if (specializationsEnabled) {
      specializationEntry = runtime.playableEntries.find(entry => entry.formulaInstanceId === specializationFormulaId) || null;
      if (!specializationEntry) {
        throw grimoireSelectionError({ blockers:[{
          code:"specialization-formula-runtime-missing",
          formulaInstanceId:specializationFormulaId
        }] });
      }
      finalPlayerCards.push({
        ...cloneRuntime(specializationEntry.card),
        sigianSpecializationGuaranteed:true
      });
    }

    let enemyHand = template.enemy.map(cloneRuntime);
    let enemyPowers = cloneRuntime(template.enemyPowers);
    let enemyDiagnostic = (template.diagnostics || []).find(item => item.side === "enemy") || template.diagnostics?.[1] || null;

    if (distributionMode === "mirror") {
      enemyHand = finalPlayerCards.map(cloneRuntime);
      enemyPowers = cloneRuntime(template.enemyPowers);
      enemyDiagnostic = {
        side:"enemy",
        distributionMode,
        baseOverlap:baseFormulaCount,
        baseCardCount:baseFormulaCount,
        finalCardCount:enemyHand.length,
        bySchool:cloneRuntime(targetBySchool),
        mirrored:true,
        generator:"sigian-grimoire-v1"
      };
    } else if (distributionMode === "arcane") {
      const standardIds = new Set(standardCards.map(card => String(card.id)));
      const enemyExcludedCardIds = baseCards
        .map(card => String(card.id || ""))
        .filter(cardId => standardIds.has(cardId));
      const enemyResult = A.generateRecoveredAstralHands(standardCards, {
        ...templateOptions,
        seed:`${seed}:sigian-enemy`,
        distributionMode:"free",
        enemyExcludedCardIds
      });
      enemyHand = enemyResult.enemy.map(cloneRuntime);
      enemyPowers = cloneRuntime(enemyResult.enemyPowers);
      enemyDiagnostic = (enemyResult.diagnostics || []).find(item => item.side === "enemy") || enemyResult.diagnostics?.[1] || null;
    }

    const baseIdSet = new Set(baseCards.map(card => String(card.id || "")));
    const schoolIndexById = new Map((A.SCHOOLS || []).map((school, index) => [school.id, index + 1]));
    const standardByGlobalId = new Map(standardCards.map(card => [
      Number(schoolIndexById.get(card.school) || 0) * 13 + Number(card.level || 0),
      card
    ]));
    const enemyBaseCards = enemyDiagnostic?.baseIds
      ? (enemyDiagnostic.baseIds || []).map(globalId => standardByGlobalId.get(Number(globalId)) || null).filter(Boolean)
      : [];
    const actualBaseOverlap = enemyBaseCards.filter(card => baseIdSet.has(String(card.id))).length;

    return {
      player:finalPlayerCards,
      enemy:enemyHand,
      playerPowers:cloneRuntime(template.playerPowers),
      enemyPowers,
      enemyTalent:options.enemyTalent || template.enemyTalent || "water",
      seed,
      recovered:false,
      distributionMode,
      sigianGrimoireId:grimoire.id,
      diagnostics:[
        {
          side:"player",
          distributionMode,
          baseOverlap:actualBaseOverlap,
          baseFormulaIds:cloneRuntime(baseFormulaIds),
          baseCardCount:baseCards.length,
          finalCardCount:finalPlayerCards.length,
          bySchool:cloneRuntime(targetBySchool),
          specializationFormulaId:specializationEntry?.formulaInstanceId || null,
          specializationGuaranteed:Boolean(specializationEntry),
          generationAttempt:playerShape?.generationAttempt || 1,
          generator:"sigian-grimoire-v1"
        },
        {
          ...(enemyDiagnostic ? cloneRuntime(enemyDiagnostic) : {}),
          side:"enemy",
          distributionMode,
          baseOverlap:actualBaseOverlap
        }
      ],
      runtime
    };
  };

  A.installSigianGrimoireRuntime = function installSigianGrimoireRuntime(engine, grimoireId) {
    if (!engine) throw new Error("Grimorio runtime: engine mancante.");
    if (experimentalEngines.has(engine)) experimentalError("ordinary-grimoire-forbidden");
    const runtime = A.materializeSigianGrimoireForRuntime(grimoireId);
    runtime.formulas.forEach(formula => A.setSigianFormulaOverride(engine, formula));
    return runtime;
  };

  A.getSigianFormulaCatalogForEngine = function getSigianFormulaCatalogForEngine(engine) {
    return formulaCatalogForEngine(engine);
  };

  A.getSigianFormulaFor = function getSigianFormulaFor(engine, source) {
    return formulaFor(engine, source);
  };

  // Storage contract only. Application/expiry/removal and execution are separate
  // capabilities; adding a declaration must never mutate the collected recipe.
  A.SIGIAN_RUNTIME_COMPONENT_SCHEMA_VERSION = 1;
  A.SIGIAN_MAX_APPLIED_SIGILS = 3;
  A.SIGIAN_MAX_IMPOSED_CONSTRAINTS = 3;
  A.prepareSigianRuntimeComponent = function prepareSigianRuntimeComponent(target, descriptor) {
    try {
      const json = value => value === null || typeof value === "string" || typeof value === "boolean"
        || (typeof value === "number" && Number.isFinite(value))
        || (Array.isArray(value) && value.every(json))
        || (value && Object.prototype.toString.call(value) === "[object Object]" && Object.values(value).every(json));
      if (!target || target.type !== "creature" || !descriptor
        || Object.keys(descriptor).some(key => !["kind", "definitionVersion", "component"].includes(key))
        || !["sigil", "constraint"].includes(descriptor.kind)
        || !Number.isSafeInteger(descriptor.definitionVersion) || descriptor.definitionVersion < 1
        || !descriptor.component || typeof descriptor.component !== "object" || Array.isArray(descriptor.component)
        || !json(descriptor.component)) {
        return { ok: false, reason: "runtime-component-invalid-descriptor" };
      }
      const isSigil = descriptor.kind === "sigil";
      const allowed = isSigil
        ? ["slotId", "collectibleId", "sigilId", "grade", "intensity", "affinity", "config", "modifiers"]
        : ["definitionId", "grade", "school", "intensity", "threshold", "damage", "percent", "multiplier", "affinity", "detail"];
      if (Object.keys(descriptor.component).some(key => !allowed.includes(key))) return { ok: false, reason: "runtime-component-invalid-parameters" };
      const definitionId = isSigil ? descriptor.component.sigilId : descriptor.component.definitionId;
      const definition = isSigil ? A.getCanonicalSigil?.(definitionId) : A.getSigianCanonicalV2?.(definitionId);
      if (!definition || (!isSigil && definition.kind !== "constraint")) return { ok: false, reason: "runtime-component-unknown-definition" };
      if (descriptor.definitionVersion !== (definition.version || 1)) return { ok: false, reason: "runtime-component-unsupported-version" };
      const recipe = A.createFormulaRecipe({ id: "runtime-component-validation", school: target.school, type: "creature",
        sigils: isSigil ? [descriptor.component] : [], constraint: isSigil ? null : descriptor.component });
      const validation = A.validateFormulaRecipe(recipe, { allowReservedSigils: true });
      if (!validation.valid) return { ok: false, reason: "runtime-component-invalid-parameters" };
      // One conceptual Sigillo may compile to multiple technical effect entries;
      // capacity always counts the conceptual declaration, not those entries.
      if (isSigil) A.compileFormulaRecipe(recipe, { validation: { allowReservedSigils: true } });
      return { ok: true, entry: { definitionId, definitionVersion: descriptor.definitionVersion,
        school: target.school, component: cloneRuntime(isSigil ? recipe.sigils[0] : recipe.constraint) } };
    } catch (_) {
      return { ok: false, reason: "runtime-component-invalid-parameters" };
    }
  };

  A.getSigianRuntimeComponents = function getSigianRuntimeComponents(unit) {
    const state = unit?.sigianRuntimeComponents;
    return cloneRuntime({ schemaVersion: state?.schemaVersion || 1, appliedSigils: state?.appliedSigils || [], imposedConstraints: state?.imposedConstraints || [] });
  };

  const runtimeExecutableDefinitions = new Set(["initiative-v1", "collective-initiative-v1", "move-first-free-lane-v1", "total-assault"]);
  const runtimeExecutableCache = new WeakMap();
  function executableSignature(value) {
    if (typeof A.stableStringify === "function") return A.stableStringify(value);
    // Core-only consumers need the same key-order-independent comparison even
    // when the multiplayer protocol has not been loaded.
    const canonical = item => Array.isArray(item) ? item.map(canonical)
      : item && typeof item === "object" ? Object.fromEntries(Object.keys(item).sort().map(key => [key, canonical(item[key])])) : item;
    return JSON.stringify(canonical(value));
  }
  function compileRuntimeEntry(unit, entry) {
    const definition = A.getCanonicalSigil(entry.definitionId);
    if (!runtimeExecutableDefinitions.has(entry.definitionId) || entry.definitionVersion !== (definition?.version || 1)) throw new Error("unsupported-runtime-capability");
    if (entry.definitionId === "total-assault" && (Number(entry.component.grade) !== 1
      || entry.component.intensity != null || Object.keys(entry.component.config || {}).length
      || entry.component.modifiers?.length)) throw new Error("unsupported-runtime-parameters");
    return A.compileFormulaRecipe(A.createFormulaRecipe({
      id: `runtime:${unit.instanceId}:${entry.ordinal}`, school: entry.school, type: "creature",
      sigils: [{ ...entry.component, slotId: `runtime-${entry.ordinal}` }]
    }), { validation: { allowReservedSigils: true } });
  }
  A.compileSigianRuntimeExecutable = function compileSigianRuntimeExecutable(unit, entry) {
    try { return { ok: true, formula: compileRuntimeEntry(unit, entry) }; }
    catch (_) { return { ok: false, reason: "runtime-activation-unsupported-capability" }; }
  };
  A.validateSigianRuntimeExecutable = function validateSigianRuntimeExecutable(entry) {
    try {
      if (entry?.execution !== "active" || !entry.compiled || !runtimeExecutableDefinitions.has(entry.definitionId)) return false;
      const compiler = A.getSigianSigilCompiler(entry.definitionId);
      const definition = A.getCanonicalSigil(entry.definitionId);
      const signature = JSON.stringify([entry.ordinal, entry.definitionId, entry.definitionVersion, entry.school, entry.component, entry.compiled, definition]);
      const cached = runtimeExecutableCache.get(entry);
      if (cached?.signature === signature && cached.compiler === compiler) return cached.valid;
      // Recompile only for validation, never for mutation: reject tampered snapshots
      // and changed definition versions instead of silently granting another effect.
      const id = entry.compiled.id;
      if (typeof id !== "string" || !id.startsWith("runtime:") || !id.endsWith(`:${entry.ordinal}`)) return false;
      const instanceId = id.slice(8, -(String(entry.ordinal).length + 1));
      const valid = executableSignature(compileRuntimeEntry({ instanceId }, entry)) === executableSignature(entry.compiled);
      runtimeExecutableCache.set(entry, { signature, compiler, valid });
      return valid;
    } catch (_) { return false; }
  };

  // null = this card has no explicit pair selection; [] = no legal pair.
  A.getSigianSwapChoices = function getSigianSwapChoices(engine, side, source) {
    const formula = formulaFor(engine, source);
    if (!formula?.sigils?.some(sigil => sigil.effect === A.SIGIAN_EFFECTS.SWAP_CREATURES)) return null;
    const enemySide = engine.getOpponentSide(side);
    const anyPair = engine.getFighter(side).power.air > engine.getFighter(enemySide).power.air;
    const refs = ["player", "enemy"].flatMap(owner => engine.getFighter(owner).board.flatMap((unit, slot) =>
      unit && unit.currentHealth > 0 ? [{ side: owner, slot, instanceId: unit.instanceId }] : []));
    const pairs = [];
    refs.forEach((first, index) => refs.slice(index + 1).forEach(second => {
      if (anyPair || first.side !== second.side) pairs.push([first, second]);
    }));
    return pairs;
  };

  A.getSigianDeathCurseChoices = function (engine, side, source) {
    if (!formulaFor(engine, source)?.sigils.some(sigil => sigil.effect === A.SIGIAN_EFFECTS.DEATH_CURSE)) return null;
    if (!A.isSigianGrimorio65Engine(engine)) return [];
    const enemy = engine.getOpponentSide(side);
    return engine.getFighter(enemy).board.flatMap((unit, slot) =>
      unit && unit.currentHealth > 0 ? [[{ side:enemy, slot, instanceId:unit.instanceId }]] : []);
  };

  A.getSigianCastTargetChoices = function (engine, side, source) {
    return A.getSigianDeathCurseChoices(engine, side, source) ?? A.getSigianSwapChoices(engine, side, source);
  };

  A.setSigianFormulaOverride = function setSigianFormulaOverride(engine, formula) {
    if (!engine) throw new Error("Override Formula: engine mancante.");
    if (experimentalEngines.has(engine) || String(formula?.id || "").startsWith(experimentalPrefix)) experimentalError("temporary-overrides-forbidden");
    const validation = A.validateFormula?.(formula);
    if (!validation?.valid) {
      throw new Error(`Override Formula non valida: ${validation?.errors?.join("; ") || "errore sconosciuto"}.`);
    }
    if (formula.source?.mode !== A.SIGIAN_MIGRATION_MODES.NATIVE) {
      throw new Error("Override Formula: serve una Formula nativa.");
    }
    let overrides = engine.__sigianFormulaOverrides;
    if (!overrides) {
      overrides = Object.create(null);
      Object.defineProperty(engine, "__sigianFormulaOverrides", {
        configurable:true,
        enumerable:false,
        writable:true,
        value:overrides
      });
    }
    overrides[formula.id] = typeof A.deepClone === "function" ? A.deepClone(formula) : JSON.parse(JSON.stringify(formula));
    return overrides[formula.id];
  };

  A.clearSigianFormulaOverrides = function clearSigianFormulaOverrides(engine) {
    if (!engine?.__sigianFormulaOverrides) return;
    Object.keys(engine.__sigianFormulaOverrides).forEach(id => delete engine.__sigianFormulaOverrides[id]);
  };

  A.resolveSigianCardEffect = function resolveSigianCardEffect(engine, side, source, trigger, events, options = {}) {
    const output = Array.isArray(events) ? events : [];
    const formula = formulaFor(engine, source);
    if (!formula) throw new Error(`Router Sigian: Formula mancante per ${source?.id || "senza-id"}.`);
    const result = A.executeSigianFormula(engine, side, formula, { trigger, source, targets: options.targets });
    output.push(...result.events);
    return { mode: A.SIGIAN_MIGRATION_MODES.NATIVE, formulaId: formula.id, events: result.events };
  };

  A.sigianEffectiveAttack = function sigianEffectiveAttack(engine, side, unit) {
    const formula = formulaFor(engine, unit);
    if (effectsInactive(unit)) {
      // Historical aura carriers encode their printed body separately from the
      // legacy self-amplified Attack. Retain that body, not the disabled aura.
      const aura = formula?.sigils?.find(sigil => sigil.effect === A.SIGIAN_EFFECTS.ATTACK_MULTIPLIER);
      const body = Number(configOf(aura).sourceBaseAttack);
      return Math.max(0, Math.trunc(Number.isFinite(body) ? body : Number(unit?.attack || 0)));
    }
    if (!formula) return Math.max(0, Math.trunc(Number(unit?.attack || 0)));
    const dynamic = formula.sigils.find(sigil => sigil.effect === A.SIGIAN_EFFECTS.ATTACK_FROM_POWER);
    if (dynamic) {
      const school = configOf(dynamic).school || formula.school;
      return Math.max(0, Math.trunc(Number(engine.getFighter(side).power?.[school] || 0)));
    }
    const aura = formula.sigils.find(sigil => sigil.effect === A.SIGIAN_EFFECTS.ATTACK_MULTIPLIER);
    const baseOverride = Number(configOf(aura).sourceBaseAttack);
    if (Number.isFinite(baseOverride)) return Math.max(0, Math.trunc(baseOverride));
    return Math.max(0, Math.trunc(Number(unit?.attack || 0)));
  };

  A.sigianCombatAttack = function sigianCombatAttack(engine, side, unit) {
    let amount = A.sigianEffectiveAttack(engine, side, unit);
    let additiveMultiplierBonus = 0;
    let presenceBonus = 0;
    const grimorio65 = A.isSigianGrimorio65Engine(engine);
    engine.getFighter(side).board.forEach(source => {
      if (!source || source.currentHealth <= 0) return;
      sigilsFor(engine, source, { effect: A.SIGIAN_EFFECTS.ATTACK_MULTIPLIER }).forEach(sigil => {
        const cfg = configOf(sigil);
        if (cfg.appliesTo !== "allied-creatures") return;
        const numerator = Number(cfg.numerator ?? 3);
        const denominator = Number(cfg.denominator ?? 2) || 1;
        const bonus = (numerator - denominator) / denominator;
        if (grimorio65 || (source.formulaInstanceId && cfg.stacking === "presence")) {
          presenceBonus = Math.max(presenceBonus, bonus);
        } else {
          additiveMultiplierBonus += bonus;
        }
      });
    });
    const multiplier = 1 + additiveMultiplierBonus + presenceBonus;
    if (multiplier !== 1) amount = presenceBonus ? Math.ceil(amount * multiplier) : Math.trunc(amount * multiplier);
    return Math.max(0, amount);
  };

  A.sigianSpellDamage = function sigianSpellDamage(engine, side, baseAmount) {
    let amount = Math.max(0, Math.trunc(baseAmount || 0));
    let additiveMultiplierBonus = 0;
    let presenceBonus = 0;
    const grimorio65 = A.isSigianGrimorio65Engine(engine);
    let flatBonus = 0;
    engine.getFighter(side).board.forEach(source => {
      if (!source || source.currentHealth <= 0) return;
      sigilsFor(engine, source, { effect: A.SIGIAN_EFFECTS.SPELL_DAMAGE_MULTIPLIER }).forEach(sigil => {
        const cfg = configOf(sigil);
        const numerator = Number(cfg.numerator ?? 3);
        const denominator = Number(cfg.denominator ?? 2) || 1;
        const bonus = (numerator - denominator) / denominator;
        if (grimorio65 || (source.formulaInstanceId && cfg.stacking === "presence")) {
          presenceBonus = Math.max(presenceBonus, bonus);
        } else {
          additiveMultiplierBonus += bonus;
        }
      });
      sigilsFor(engine, source, { effect: A.SIGIAN_EFFECTS.SPELL_DAMAGE_BONUS }).forEach(sigil => {
        flatBonus += scaleAmount(engine, side, formulaFor(engine, source), sigil);
      });
    });
    const multiplier = 1 + additiveMultiplierBonus + presenceBonus;
    if (multiplier !== 1) amount = presenceBonus ? Math.ceil(amount * multiplier) : Math.trunc(amount * multiplier);
    amount += flatBonus;
    if (engine.getFighter(side).passives?.includes("battle_lord")) amount += 1;
    return Math.max(0, amount);
  };

  A.sigianReduceIncomingDamage = function sigianReduceIncomingDamage(engine, targetSide, targetKind, amount) {
    let result = Math.max(0, Math.trunc(amount || 0));
    const active = [];
    engine.getFighter(targetSide).board.forEach(source => {
      if (!source || source.currentHealth <= 0) return;
      sigilsFor(engine, source, { effect: A.SIGIAN_EFFECTS.DAMAGE_REDUCTION })
        .forEach(sigil => active.push({ sigil, personal:Boolean(source.formulaInstanceId) }));
    });

    let presenceApplied = false;
    active.filter(({ sigil }) => {
      const cfg = configOf(sigil);
      return cfg.mode === "halve" && (!cfg.targetKinds || cfg.targetKinds.includes(targetKind));
    }).forEach(({ sigil, personal }) => {
      if (A.isSigianGrimorio65Engine(engine) || (personal && configOf(sigil).stacking === "presence")) {
        if (!presenceApplied) result = Math.ceil(result / 2);
        presenceApplied = true;
      } else {
        result = Math.trunc(result / 2);
      }
    });

    const subtractors = active.filter(({ sigil }) => {
      const cfg = configOf(sigil);
      return cfg.mode === "subtract" && (!cfg.targetKinds || cfg.targetKinds.includes(targetKind));
    });
    if (subtractors.length > 0) {
      const cfg = configOf(subtractors[0].sigil);
      if (result > Number(cfg.threshold ?? 0)) result -= Math.max(0, Math.trunc(Number(cfg.value || 0)));
    }

    if (result > 1 && engine.getFighter(targetSide).passives?.includes("stone_skin")) result -= 1;
    return Math.max(0, result);
  };

  A.sigianIsMultiTargetAttack = function sigianIsMultiTargetAttack(engine, unit) {
    return sigilsFor(engine, unit, { effect: A.SIGIAN_EFFECTS.ATTACK_ALL }).length > 0;
  };

  A.sigianHasInitiative = function sigianHasInitiative(engine, side, unit) {
    const board = engine.getFighter(side).board;
    if (!unit || unit.currentHealth <= 0 || !board.includes(unit)) return false;
    return board.some(source => {
      if (!source || source.currentHealth <= 0) return false;
      return sigilsFor(engine, source, { effect: A.SIGIAN_EFFECTS.INITIATIVE }).some(sigil => {
        const cfg = configOf(sigil);
        // Reject unsupported versions/shapes rather than interpreting future semantics.
        if (cfg.capabilityVersion !== 1 || sigil.kind !== A.SIGIAN_SIGIL_KINDS.PASSIVE
          || sigil.trigger !== "passive" || sigil.modifiers.length !== 1
          || Object.keys(cfg).some(key => !["capabilityVersion", "appliesTo"].includes(key))) return false;
        return cfg.appliesTo === "allied-creatures" || (cfg.appliesTo === "source" && source === unit);
      });
    });
  };

  A.sigianBeforeUnitAttack = function sigianBeforeUnitAttack(engine, side, slot, unit, events) {
    const formula = formulaFor(engine, unit);
    if (!formula) return;
    executeTrigger(engine, side, formula, "onBeforeAttack", { source: unit, slot }, events);
    engine.checkWinner();
  };

  function absorptionSigilFor(engine, sourceUnit, sourceCard) {
    const source = sourceUnit || sourceCard;
    if (effectsInactive(source)) return null;
    if (!source) return null;
    const formula = formulaFor(engine, source);
    if (!formula) return null;
    const sigil = formula.sigils.find(item => item.effect === A.SIGIAN_EFFECTS.LIFESTEAL) || null;
    return sigil ? { formula, sigil } : null;
  }

  function resolveAbsorption(engine, sourceSide, sourceUnit, sourceCard, targetKind, actual, events) {
    if (actual <= 0) return 0;
    const found = absorptionSigilFor(engine, sourceUnit, sourceCard);
    if (!found) return 0;
    const cfg = configOf(found.sigil);
    if (cfg.onlyTargetKind && cfg.onlyTargetKind !== targetKind) return 0;
    const amount = scaleAmount(engine, sourceSide, found.formula, found.sigil, { damageDealt: actual });
    if (amount <= 0) return 0;

    if (cfg.healTarget === "self-hero") {
      return healHero(engine, sourceSide, amount, found.formula.id, events);
    }

    if (!sourceUnit || sourceUnit.currentHealth <= 0) return 0;
    const healed = healUnit(sourceUnit, amount);
    if (healed > 0) events?.push({ type: "astralVampireHeal", side: sourceSide, amount: healed, sourceId: sourceUnit.instanceId });
    return healed;
  }

  A.sigianOnUnitDamageDealt = function sigianOnUnitDamageDealt(engine, sourceSide, sourceUnit, sourceCard, actual, events) {
    return resolveAbsorption(engine, sourceSide, sourceUnit, sourceCard, "creature", actual, events);
  };

  A.sigianOnHeroDamageDealt = function sigianOnHeroDamageDealt(engine, sourceSide, sourceUnit, sourceCard, actual, events) {
    return resolveAbsorption(engine, sourceSide, sourceUnit, sourceCard, "hero", actual, events);
  };

  A.sigianOnUnitDamaged = function sigianOnUnitDamaged(engine, targetSide, targetSlot, targetUnit, sourceSide, sourceUnit, actual, events) {
    if (!targetUnit || targetUnit.currentHealth <= 0 || actual <= 0 || !sourceUnit) return;
    const formula = formulaFor(engine, targetUnit);
    if (!formula) return;
    executeTrigger(engine, targetSide, formula, "onDamaged", {
      source: targetUnit,
      slot: targetSlot,
      eventSourceSide: sourceSide,
      eventSourceUnit: sourceUnit,
      eventSourceSlot: engine.getFighter(sourceSide).board.indexOf(sourceUnit),
      damageDealt: actual
    }, events);
  };

  A.sigianPersonalRebirthRequiresDeath = function (engine, unit) {
    return Boolean(engine.__sigianFormulaOverrides?.[unit?.id]
      && sigilsFor(engine, unit, { trigger:"onSelfDeath", effect:A.SIGIAN_EFFECTS.RESURRECT })
        .some(sigil => configOf(sigil).eternal === true));
  };

  A.sigianResolveDeathCurses = function (engine, side, unit, events) {
    // The N03 recipient is pinned at application, independent of Wind Shift.
    for (const curse of unit.sigianDeathCurses || []) {
      A.astralApplyHeroDamage(engine, side, curse.targetSide, 3, { sourceKind:"effect", sourceUnit:unit, reason:"death-curse" }, events);
      changeAllPowers(engine, curse.targetSide, -1, "death-curse", events);
    }
  };

  A.sigianResolveSelfDeath = function sigianResolveSelfDeath(engine, side, slot, unit, events, options = {}) {
    if (A.isSigianGrimorio65Engine(engine) && !options.afterRealDeath) experimentalError("real-death-required-before-rebirth");
    if (effectsInactive(unit)) return false;
    const formula = formulaFor(engine, unit);
    if (!formula) return false;
    const sigils = formula.sigils.filter(sigil => sigil.trigger === "onSelfDeath" && sigil.effect === A.SIGIAN_EFFECTS.RESURRECT);
    for (const sigil of sigils) {
      if (!conditionPasses(engine, side, sigil)) continue;
      const cfg = configOf(sigil);
      const limited = cfg.maxRevives != null && Number.isFinite(Number(cfg.maxRevives));
      const maxRevives = limited ? Math.max(0, Math.trunc(Number(cfg.maxRevives))) : null;
      const used = Math.max(0, Math.trunc(Number(unit.sigianRebirthsUsed || 0)));
      if (limited && used >= maxRevives) continue;

      unit.currentHealth = unit.health;
      if (limited) unit.sigianRebirthsUsed = used + 1;
      if (!options.afterRealDeath && typeof engine.getOwnerTurnCount === "function") unit.summonedOnOwnerTurn = engine.getOwnerTurnCount(side);
      events?.push({ type: "astralPhoenixRebirth", side, slot, cardId: unit.id, health: unit.currentHealth });
      return true;
    }
    return false;
  };

  A.sigianTriggerAnyDeath = function sigianTriggerAnyDeath(engine, deadUnit, events) {
    ["player", "enemy"].forEach(side => {
      const living = engine.getFighter(side).board.filter(unit => unit && unit.currentHealth > 0);
      const keepers = living.filter(unit => sigilsFor(engine, unit, { trigger: "onAnyDeath", effect: A.SIGIAN_EFFECTS.POWER }).some(sigil => configOf(sigil).eventType === "astralDeathKeeper")).length;
      if (keepers > 0) {
        const owner = engine.getFighter(side);
        owner.power.death = Math.min(engine.rules.maxPower, owner.power.death + keepers);
        events?.push({ type: "astralDeathKeeper", side, amount: keepers, deadId: deadUnit.id });
      }

      let deathHeal = 0;
      let reason = null;
      living.forEach(unit => {
        sigilsFor(engine, unit, { trigger: "onAnyDeath", effect: A.SIGIAN_EFFECTS.HEAL }).forEach(sigil => {
          deathHeal += Math.max(0, scaleAmount(engine, side, formulaFor(engine, unit), sigil));
          reason = configOf(sigil).reason || formulaFor(engine, unit)?.id || reason;
        });
      });
      if (deathHeal > 0) healHero(engine, side, deathHeal, reason, events);
    });
  };

  A.sigianPreviewCardValue = function sigianPreviewCardValue(engine, side, card) {
    const formula = formulaFor(engine, card);
    if (!formula) return null;
    const sigil = formula.sigils.find(item =>
      item.trigger === "onPlay" &&
      [A.SIGIAN_EFFECTS.DAMAGE, A.SIGIAN_EFFECTS.HEAL, A.SIGIAN_EFFECTS.DRAIN].includes(item.effect) &&
      [A.SIGIAN_SCALE_MODES.SOURCE_POWER].includes(scaleOf(item)?.mode)
    );
    if (!sigil) return null;
    const target = targetOf(sigil);
    const base = scaleAmount(engine, side, formula, sigil);
    if (sigil.effect === A.SIGIAN_EFFECTS.HEAL) return { base, kind: "heal", modified: base, effective: base, targetSide: side };
    const targetSide = target?.side === A.SIGIAN_TARGET_SIDES.ENEMY ? engine.getOpponentSide(side) : side;
    const targetKind = target?.kind === A.SIGIAN_TARGET_KINDS.CREATURES ? "creature" : "hero";
    const modified = A.sigianSpellDamage(engine, side, base);
    const reduced = A.sigianReduceIncomingDamage(engine, targetSide, targetKind, modified);
    const effective = targetKind === "hero"
      ? Math.min(reduced, Math.max(0, Number(engine.getFighter(targetSide).hp || 0)))
      : reduced;
    return { base, kind: "damage", targetKind, modified, effective, targetSide };
  };
})(window.Arcane = window.Arcane || {});
