(function (A) {
  "use strict";

  const SCHOOL_ORDER = Object.freeze(["fire", "water", "air", "nature", "death"]);
  const SCHOOL_INDEX = Object.freeze(Object.fromEntries(SCHOOL_ORDER.map((school, index) => [school, index + 1])));

  const AI_CARD_COUNTS = Object.freeze({
    novice: 15,
    intermediate: 15,
    advanced: 17,
    master: 20,
    grandmaster: 20
  });
  const SPELLBOOK_CACHE_LIMIT = 24;
  const TOURNAMENT_SAMPLING_BUDGET = 4096;
  const spellbookCache = new Map();
  const spellbookCacheStats = { hits: 0, misses: 0 };

  function cacheKey(cards, options) {
    const powers = value => value ? SCHOOL_ORDER.map(school => Number(value[school] || 0)) : null;
    return JSON.stringify({
      cards: (cards || []).map(card => [card.id, card.school, card.level, card.type]),
      allowedCardIds: options?.allowedCardIds ? [...options.allowedCardIds].map(String).sort() : null,
      enemyExcludedCardIds: options?.enemyExcludedCardIds ? [...options.enemyExcludedCardIds].map(String).sort() : null,
      seed: String(options?.seed || "astral-recovered-spellbook"),
      mode: options?.mode || "duel",
      distributionMode: options?.distributionMode || "free",
      enemyDifficulty: options?.enemyDifficulty || "advanced",
      playerSpecialization: options?.playerSpecialization || null,
      enemySpecialization: options?.enemySpecialization || null,
      playerGuaranteedFormulaId: options?.playerGuaranteedFormulaId || null,
      enemyGuaranteedFormulaId: options?.enemyGuaranteedFormulaId || null,
      playerAbilities: [...(options?.playerAbilities || [])].map(Number).sort((a, b) => a - b),
      enemyAbilities: [...(options?.enemyAbilities || [])].map(Number).sort((a, b) => a - b),
      playerInitialPowers: powers(options?.playerInitialPowers),
      enemyInitialPowers: powers(options?.enemyInitialPowers),
      restrictedMode: Boolean(options?.restrictedMode),
      maxGenerationAttempts: Number(options?.maxGenerationAttempts || 2000000)
    });
  }

  function readCachedSpellbook(key) {
    if (!spellbookCache.has(key)) {
      spellbookCacheStats.misses += 1;
      return null;
    }
    const value = spellbookCache.get(key);
    spellbookCache.delete(key);
    spellbookCache.set(key, value);
    spellbookCacheStats.hits += 1;
    return A.deepClone(value);
  }

  function cacheSpellbook(key, value) {
    spellbookCache.set(key, A.deepClone(value));
    while (spellbookCache.size > SPELLBOOK_CACHE_LIMIT) spellbookCache.delete(spellbookCache.keys().next().value);
    return value;
  }

  const ABILITY = Object.freeze({
    EFREETS_KNOWLEDGE: 30,
    SEA_KNOWLEDGE: 31,
    TITANS_KNOWLEDGE: 32,
    STONE_KNOWLEDGE: 33,
    HELL_KNOWLEDGE: 34
  });

  // Bit flags matching the counters built by astral.exe:0x446A9C.
  const FLAG = Object.freeze({
    ELEMENTAL: 1 << 0,
    C24: 1 << 1,
    C30: 1 << 2,
    HEALING: 1 << 3,
    C34: 1 << 4,
    DAMAGE: 1 << 5,
    C38: 1 << 6,
    C3C: 1 << 7,
    C40: 1 << 8,
    C54: 1 << 9,
    DEATH_UTILITY: 1 << 10,
    FIRE_SUPPORT: 1 << 11,
    POWER_ENGINE: 1 << 12
  });

  const CARD_FLAGS = new Uint16Array(79);
  function mark(ids, flag) {
    ids.forEach(id => { CARD_FLAGS[id] |= flag; });
  }

  mark([23, 36, 49, 63], FLAG.ELEMENTAL);
  mark([19, 21, 47], FLAG.C24);
  mark([56, 58], FLAG.C30);
  // Exact multiword bit mask stored at 0x4475F0.
  mark([27, 36, 56, 58, 61, 73], FLAG.HEALING);
  mark([16, 70], FLAG.C34);
  // Exact multiword bit mask stored at 0x4475F8.
  mark([21, 24, 31, 45, 47, 73], FLAG.DAMAGE);
  mark([22, 70], FLAG.C38);
  mark([57, 61], FLAG.C3C);
  mark([16, 34, 68], FLAG.C40);
  mark([34, 68], FLAG.C54);
  // The branch chain at 0x446F58 includes Lich and Vampire, not Drain Life.
  mark([68, 70, 71, 72, 75, 76], FLAG.DEATH_UTILITY);
  mark([21, 23, 25], FLAG.FIRE_SUPPORT);
  mark([57, 70], FLAG.POWER_ENGINE);

  function normalizeAbilities(abilities) {
    return new Set((abilities || []).map(Number).filter(Number.isFinite));
  }

  function cardGlobalId(card) {
    return (SCHOOL_INDEX[card.school] || 0) * 13 + Number(card.level);
  }

  function difficultyLevel(id) {
    return A.DIFFICULTIES?.[id]?.recoveredLevel || ({
      novice: 1,
      intermediate: 2,
      advanced: 3,
      master: 4,
      grandmaster: 5
    }[id] || 3);
  }

  function spellbookCount(options, side) {
    if (options?.mode === "tournament") return 20;
    if (options?.mode === "multiplayer") return 20;
    if (options?.mode === "network-equalized") return side === "player" ? 20 : 19;
    if (side === "player") return 20;
    return AI_CARD_COUNTS[options?.enemyDifficulty] || 17;
  }

  function actorClass(options, side) {
    if (options?.mode === "tournament") {
      const specialization = side === "player" ? options.playerSpecialization : options.enemySpecialization;
      const table = { necromancer: 1, battlemage: 2, druid: 3, thundermage: 4, stormmage: 5 };
      return table[specialization] || 1;
    }
    if (options?.mode === "multiplayer") return 0;
    return side === "player" ? 0 : difficultyLevel(options?.enemyDifficulty);
  }

  function generateBasePowers(rng, ordinal, abilities) {
    const target = ordinal === 1 ? 20 : 19;
    const values = new Uint8Array(5);
    let accepted = false;

    for (let attempt = 0; attempt < 100000; attempt += 1) {
      let sum = 0;
      let fours = 0;
      let hasSix = false;
      for (let i = 0; i < 5; i += 1) {
        let value = 3 + rng.int(3);
        const adjustment = rng.int(10);
        if (adjustment === 0) value -= 1;
        else if (adjustment === 1) value += 1;
        values[i] = value;
        sum += value;
        if (value === 4) fours += 1;
        if (value === 6) hasSix = true;
      }
      if (sum !== target) continue;
      if (ordinal === 1 && hasSix) continue;
      if (ordinal === 2 && fours === 5) continue;
      accepted = true;
      break;
    }

    if (!accepted) {
      values.set(ordinal === 1 ? [4, 4, 4, 4, 4] : [3, 4, 4, 4, 4]);
    }

    for (let i = 0; i < 5; i += 1) {
      if (abilities.has(11 + i)) values[i] += 1; // Craft
      if (abilities.has(1 + i)) values[i] += 2;  // Mystery
      if (i < 4 && abilities.has(16 + i)) values[i] = Math.max(0, values[i] - 1); // Penalty
    }

    return Object.fromEntries(SCHOOL_ORDER.map((school, index) => [school, values[index]]));
  }

  function buildNumericIndex(cards, allowedCardIds) {
    const cardByGlobalId = Array(79).fill(null);
    const isSpell = new Uint8Array(79);
    const allowed = new Uint8Array(79);
    const restriction = allowedCardIds ? new Set(allowedCardIds) : null;

    cards.forEach(card => {
      const globalId = cardGlobalId(card);
      if (globalId < 14 || globalId > 78) return;
      cardByGlobalId[globalId] = card;
      isSpell[globalId] = card.type === "spell" ? 1 : 0;
      allowed[globalId] = !restriction || restriction.has(card.id) ? 1 : 0;
    });

    return { cardByGlobalId, isSpell, allowed };
  }

  function addAbilityCards(bookIds, numeric, abilities) {
    const additions = [];
    if (abilities.has(ABILITY.EFREETS_KNOWLEDGE)) additions.push(26);
    if (abilities.has(ABILITY.SEA_KNOWLEDGE)) additions.push(39);
    if (abilities.has(ABILITY.TITANS_KNOWLEDGE)) additions.push(52);
    if (abilities.has(ABILITY.STONE_KNOWLEDGE)) additions.push(65);
    if (abilities.has(ABILITY.HELL_KNOWLEDGE)) additions.push(78);

    additions.forEach(globalId => {
      if (!numeric.cardByGlobalId[globalId] || !numeric.allowed[globalId]) return;
      if (!bookIds.includes(globalId)) bookIds.push(globalId);
    });
  }

  // Complete finite search of a 20-card Tournament complement. Bounds only
  // discard branches that cannot satisfy the existing sampler counters.
  function findTournamentBook(numeric, powers, excluded, ordinal, accept) {
    const ids = [];
    for (let school = 1; school <= 5; school += 1) {
      for (let level = 1; level <= 12; level += 1) {
        const id = school * 13 + level;
        if (numeric.allowed[id] && numeric.cardByGlobalId[id] && !excluded.has(id)) ids.push(id);
      }
    }
    const feature = id => {
      const flags = CARD_FLAGS[id];
      return [Number(id % 13 === 12), ...Object.values(FLAG).map(flag => Number(Boolean(flags & flag))),
        Number(id === 42)];
    };
    // Resolve scarce coupled counters before interchangeable filler cards.
    ids.sort((a, b) => feature(b).reduce((sum, n) => sum + n, 0)
      - feature(a).reduce((sum, n) => sum + n, 0) || a - b);
    const vectors = ids.map(feature);
    const sums = Array(15).fill(0);
    const schools = Array(6).fill(0);
    const bandIndex = id => (Math.floor(id / 13) - 1) * 3 + Math.floor((id % 13 - 1) / 4);
    const bands = Array(15).fill(0);
    // Match the sampler's low/middle/high opening in each school. A band
    // absent from the authorized pool follows its existing relaxed path.
    const requiredBands = Array(15).fill(false);
    numeric.allowed.forEach((allowed, id) => {
      if (allowed && numeric.cardByGlobalId[id] && id % 13 !== 0) requiredBands[bandIndex(id)] = true;
    });
    const chosen = [];
    const suffix = Array.from({ length: ids.length + 1 }, () => Array(36).fill(0));
    for (let i = ids.length - 1; i >= 0; i -= 1) {
      suffix[i] = suffix[i + 1].slice();
      vectors[i].forEach((value, j) => { suffix[i][j] += value; });
      suffix[i][15 + Math.floor(ids[i] / 13)] += 1;
      suffix[i][21 + bandIndex(ids[i])] += 1;
    }
    // vector: level12, elemental, c24, c30, healing, c34, damage,
    // c38, c3c, c40, c54, deathUtility, fireSupport, powerEngine, priest.
    function visit(index) {
      const left = 20 - chosen.length;
      if (left < 0 || ids.length - index < left) return null;
      for (let school = 1; school <= 5; school += 1) {
        if (schools[school] > 5 || schools[school] + suffix[index][15 + school] < 3) return null;
      }
      for (let band = 0; band < 15; band += 1) {
        if (requiredBands[band] && !bands[band] && !suffix[index][21 + band]) return null;
      }
      if (sums[0] > 1 || sums[0] + suffix[index][0] < 1
        || sums[1] > 2 || sums[1] + suffix[index][1] < 1
        || sums[2] > (ordinal === 1 ? 1 : 3) || sums[2] + suffix[index][2] < 1
        || sums[3] > 1 || sums[4] + suffix[index][4] < 1
        || sums[5] > 1 || sums[6] > 2 || sums[6] + suffix[index][6] < 2
        || sums[7] > 1 || sums[8] > 1 || sums[9] > 2
        || (powers.water + powers.death > 8 && sums[10] > 1)
        || sums[11] + suffix[index][11] < 2
        || sums[13] + sums[14] > 1
        || sums[13] + sums[14] + suffix[index][13] + suffix[index][14] < 1) return null;
      const penalty = chosen.includes(70) ? (powers.fire > 3 ? 1 : 2) : 0;
      if (sums[12] + suffix[index][12] < penalty) return null;
      if (left === 0) {
        if (schools.slice(1).some(count => count < 3) || sums[0] !== 1 || sums[1] < 1
          || sums[2] < 1 || sums[4] < 1 || sums[6] !== 2 || sums[11] < 2
          || sums[13] + sums[14] !== 1 || sums[12] < penalty) return null;
        if (requiredBands.some((required, band) => required && !bands[band])) return null;
        return !accept || accept(chosen) ? chosen.slice() : null;
      }
      if (index === ids.length) return null;
      const id = ids[index];
      chosen.push(id);
      bands[bandIndex(id)] += 1;
      schools[Math.floor(id / 13)] += 1;
      vectors[index].forEach((value, j) => { sums[j] += value; });
      const found = visit(index + 1);
      vectors[index].forEach((value, j) => { sums[j] -= value; });
      schools[Math.floor(id / 13)] -= 1;
      chosen.pop();
      bands[bandIndex(id)] -= 1;
      return found || visit(index + 1);
    }
    return visit(0);
  }

  function generateOne(numeric, rng, options) {
    const cardCount = options.cardCount;
    const ordinal = options.ordinal;
    const actorClassValue = options.actorClassValue;
    const abilities = normalizeAbilities(options.abilities);
    const excludedBaseIds = options.excludedBaseIds instanceof Set
      ? options.excludedBaseIds
      : new Set(options.excludedBaseIds || []);
    const powers = options.powers || generateBasePowers(rng, ordinal, abilities);
    const powerValues = SCHOOL_ORDER.map(school => Number(powers[school] || 0));
    const maxPerSchool = Math.floor(cardCount / 5) + 1;
    const minPerSchool = maxPerSchool - 2;
    const restrictedMode = Boolean(options.restrictedMode);
    const maxGenerationAttempts = Number(options.maxGenerationAttempts || 2000000);

    // Reused typed arrays keep the literal rejection sampler fast enough for browsers.
    const selectedStamp = new Uint32Array(79);
    const schoolCounts = new Uint8Array(6);
    const spellCounts = new Uint8Array(6);
    const levels = new Uint8Array(36); // six slots for each school; base maximum is five.
    const chosen = new Uint8Array(Math.max(cardCount, 24));
    let stamp = 0;

    for (let generationAttempt = 1; generationAttempt <= maxGenerationAttempts; generationAttempt += 1) {
      stamp += 1;
      if (stamp === 0xffffffff) {
        selectedStamp.fill(0);
        stamp = 1;
      }
      schoolCounts.fill(0);
      spellCounts.fill(0);

      let level12 = 0;
      let elementals = 0;
      let c24 = 0;
      let c30 = 0;
      let healing = 0;
      let c34 = 0;
      let damage = 0;
      let powerEngine = 0;
      let c38 = 0;
      let c3c = 0;
      let c40 = 0;
      let c54 = 0;
      let fireBalance = 0;
      let deathUtility = 0;
      let failed = false;

      for (let position = 1; position <= cardCount; position += 1) {
        let schoolIndex = 0;
        let level = 0;
        let globalId = 0;
        let found = false;

        for (let candidateAttempt = 1; candidateAttempt <= 5000; candidateAttempt += 1) {
          if (options.candidateBaseIds) {
            globalId = options.candidateBaseIds[position - 1];
            schoolIndex = Math.floor(globalId / 13);
            level = globalId % 13;
          } else if (position <= 15 && candidateAttempt <= 200) {
            schoolIndex = Math.floor((position + 2) / 3);
            if (candidateAttempt <= 100) {
              const band = (position + 2) % 3;
              level = band * 4 + 1 + rng.int(4);
            } else {
              level = 1 + rng.int(12);
            }
          } else {
            schoolIndex = 1 + rng.int(5);
            level = 1 + rng.int(12);
          }

          globalId = schoolIndex * 13 + level;
          if (!numeric.cardByGlobalId[globalId] || !numeric.allowed[globalId]) continue;
          if (excludedBaseIds.has(globalId)) continue;
          if (selectedStamp[globalId] === stamp) continue;
          if (schoolCounts[schoolIndex] >= maxPerSchool) continue;
          found = true;
          break;
        }

        if (!found) {
          failed = true;
          break;
        }

        selectedStamp[globalId] = stamp;
        chosen[position - 1] = globalId;
        const schoolOffset = (schoolIndex - 1) * 6;
        levels[schoolOffset + schoolCounts[schoolIndex]] = level;
        schoolCounts[schoolIndex] += 1;
        spellCounts[schoolIndex] += numeric.isSpell[globalId];

        if (level === 12) level12 += 1;
        const flags = CARD_FLAGS[globalId];
        if (flags & FLAG.ELEMENTAL) elementals += 1;
        if (flags & FLAG.C24) c24 += 1;
        if (flags & FLAG.C30) c30 += 1;
        if (flags & FLAG.HEALING) healing += 1;
        if (flags & FLAG.C34) c34 += 1;
        if (flags & FLAG.DAMAGE) damage += 1;
        if (flags & FLAG.C38) c38 += 1;
        if (flags & FLAG.C3C) c3c += 1;
        if (flags & FLAG.C40) c40 += 1;
        if (flags & FLAG.C54) c54 += 1;
        if (flags & FLAG.DEATH_UTILITY) deathUtility += 1;
        if (flags & FLAG.FIRE_SUPPORT) fireBalance += 1;
        if (globalId === 70) fireBalance -= powerValues[0] > 3 ? 1 : 2;
        if (flags & FLAG.POWER_ENGINE) powerEngine += 1;

        // Priest of Air is accepted as the unique power engine only on a rare roll.
        if (globalId === 42) {
          powerEngine += 1;
          const range = restrictedMode ? 10 : (18 - ordinal * 5);
          if (rng.int(range) !== 0) powerEngine += 20;
        }
      }

      if (failed) continue;
      if (level12 !== 1 || healing === 0 || c30 === 2) continue;

      if (elementals === 0 || elementals > 2) continue;

      if (cardCount >= 19) {
        if (damage !== 2) continue;
        if (c24 < 1) continue;
        if (c24 > 1 && ordinal === 1) continue;
        if (c34 > 1) continue;
        if (powerEngine !== 1) continue;
        if (c38 === 2 || c3c === 2 || c40 === 3) continue;
        if (c54 === 2 && powerValues[1] + powerValues[4] > 8) continue;
        if (fireBalance < 0 || deathUtility < 2) continue;
      }

      let threeCardSchools = 0;
      let invalid = false;
      for (let schoolIndex = 1; schoolIndex <= 5; schoolIndex += 1) {
        const count = schoolCounts[schoolIndex];
        if (count < minPerSchool) { invalid = true; break; }
        if (count === 3) threeCardSchools += 1;
      }
      if (invalid) continue;
      if (threeCardSchools > 1 && actorClassValue <= 0) continue;

      if (actorClassValue <= 0) {
        for (let schoolIndex = 1; schoolIndex <= 5; schoolIndex += 1) {
          const count = schoolCounts[schoolIndex];
          const spells = spellCounts[schoolIndex];
          if (count === 3 && spells > 1) { invalid = true; break; }
          if (count > 3 && (spells < 1 || spells > 2)) { invalid = true; break; }

          let highest = 0;
          let secondHighest = 0;
          const schoolOffset = (schoolIndex - 1) * 6;
          for (let i = 0; i < count; i += 1) {
            const level = levels[schoolOffset + i];
            if (level > highest) {
              secondHighest = highest;
              highest = level;
            } else if (level > secondHighest) {
              secondHighest = level;
            }
          }
          if (highest === 12) {
            if (count !== 3 || secondHighest < ordinal + 5 || secondHighest > ordinal + 7) {
              invalid = true;
              break;
            }
          }
        }
      }
      if (invalid) continue;

      const baseIds = Array.from(chosen.slice(0, cardCount));
      if (options.acceptBaseIds && !options.acceptBaseIds(baseIds)) continue;
      const bookIds = [...baseIds];
      addAbilityCards(bookIds, numeric, abilities);
      bookIds.sort((left, right) => {
        const leftSchool = Math.floor(left / 13);
        const rightSchool = Math.floor(right / 13);
        return leftSchool === rightSchool ? (left % 13) - (right % 13) : leftSchool - rightSchool;
      });

      const hand = bookIds.map(globalId => A.deepClone(numeric.cardByGlobalId[globalId]));
      return {
        hand,
        powers,
        baseIds,
        baseCardCount: cardCount,
        finalCardCount: hand.length,
        generationAttempt,
        ...(options.candidateBaseIds ? { construction: "finite-constraint-search-v1" } : {}),
        bySchool: Object.fromEntries(SCHOOL_ORDER.map((school, index) => [school, schoolCounts[index + 1]])),
        stats: {
          level12,
          elementals,
          healing,
          damage,
          powerEngine,
          deathUtility,
          fireBalance
        }
      };
    }

    if (options.candidateBaseIds) throw new Error("Tournament constructive witness rejected by canonical validation or Priest gate.");
    throw new Error(`Generazione Astral non riuscita dopo ${maxGenerationAttempts} tentativi.`);
  }

  A.ASTRAL_SPELLBOOK_RE = Object.freeze({
    schoolOrder: SCHOOL_ORDER,
    aiCardCounts: AI_CARD_COUNTS,
    abilityIds: ABILITY,
    sourceFunction: "astral.exe:0x446A9C",
    generator: "literal optimized rejection sampler",
    tournamentPairRecoveryVersion: 1,
    tournamentSamplingBudget: TOURNAMENT_SAMPLING_BUDGET,
    validationMasks: Object.freeze({ healing: "0x4475F0", damage: "0x4475F8" })
  });

  A.getRecoveredAstralSpellbookCount = function getRecoveredAstralSpellbookCount(options, side) {
    return spellbookCount(options || {}, side || "player");
  };

  function handFromBaseIds(baseIds, numeric, abilities) {
    const bookIds = [...baseIds];
    addAbilityCards(bookIds, numeric, normalizeAbilities(abilities));
    bookIds.sort((left, right) => {
      const leftSchool = Math.floor(left / 13);
      const rightSchool = Math.floor(right / 13);
      return leftSchool === rightSchool ? (left % 13) - (right % 13) : leftSchool - rightSchool;
    });
    return bookIds.map(globalId => A.deepClone(numeric.cardByGlobalId[globalId]));
  }

  function bySchoolFromBaseIds(baseIds) {
    const counts = Object.fromEntries(SCHOOL_ORDER.map(school => [school, 0]));
    baseIds.forEach(globalId => {
      const school = SCHOOL_ORDER[Math.floor(globalId / 13) - 1];
      if (school) counts[school] += 1;
    });
    return counts;
  }

  function appendGuaranteedFormula(result, numeric, formulaId) {
    const requestedId = String(formulaId || "").trim();
    if (!requestedId) return result;
    const card = numeric.cardByGlobalId.find(candidate => candidate?.id === requestedId) || null;
    if (!card) throw new Error(`Formula di Specializzazione non trovata nel pool: ${requestedId}`);
    const alreadyPresent = result.hand.some(candidate => candidate?.id === requestedId);
    if (alreadyPresent) {
      return {
        ...result,
        specializationFormulaId:requestedId,
        specializationGuaranteed:true,
        finalCardCount:result.hand.length
      };
    }
    const hand = [...result.hand, A.deepClone(card)].sort((left, right) => {
      const leftId = cardGlobalId(left);
      const rightId = cardGlobalId(right);
      return leftId - rightId;
    });
    return {
      ...result,
      hand,
      specializationFormulaId:requestedId,
      specializationGuaranteed:true,
      finalCardCount:hand.length
    };
  }

  A.generateRecoveredAstralHands = function generateRecoveredAstralHands(cards, options) {
    const key = cacheKey(cards, options);
    const cached = readCachedSpellbook(key);
    if (cached) return cached;
    const sourceRng = A.createRng(options?.seed || "astral-recovered-spellbook");
    let draws = 0;
    const rng = { seed: sourceRng.seed, int(max) { draws += 1; return sourceRng.int(max); } };
    const forkRng = () => {
      const fork = A.createRng(sourceRng.seed);
      for (let i = 0; i < draws; i += 1) fork.next();
      return fork;
    };
    const numeric = buildNumericIndex(cards, options?.allowedCardIds);
    const enemyExcludedCardIds = new Set((options?.enemyExcludedCardIds || []).map(String));
    const enemyAllowedCardIds = enemyExcludedCardIds.size
      ? cards.filter(card => !enemyExcludedCardIds.has(String(card.id))).map(card => card.id)
      : options?.allowedCardIds;
    const enemyNumeric = enemyExcludedCardIds.size ? buildNumericIndex(cards, enemyAllowedCardIds) : numeric;
    const playerAbilities = options?.playerAbilities || [];
    const enemyAbilities = options?.enemyAbilities || [];
    const playerCount = spellbookCount(options, "player");
    const distributionMode = ["arcane", "free", "mirror"].includes(options?.distributionMode)
      ? options.distributionMode
      : "free";
    const enemyCount = distributionMode === "mirror" ? playerCount : spellbookCount(options, "enemy");
    const multiplayer = options?.mode === "multiplayer";

    const paired = options?.mode === "tournament" && distributionMode === "arcane";
    let complement = null;
    let complementPowers = null;
    let committedEnemyPowers = null;
    let constructingPair = false;
    if (paired) {
      // Necessary shared-resource checks reject exhausted pools before sampling.
      const available = (index, predicate) => index.allowed.reduce((count, allowed, id) =>
        count + Number(Boolean(allowed && index.cardByGlobalId[id] && id % 13 !== 0 && predicate(id))), 0);
      for (const [name, predicate, minimum] of [
        ["base cards", () => true, 40],
        ["damage", id => CARD_FLAGS[id] & FLAG.DAMAGE, 4],
        ["healing", id => CARD_FLAGS[id] & FLAG.HEALING, 2],
        ["elemental", id => CARD_FLAGS[id] & FLAG.ELEMENTAL, 2],
        ...SCHOOL_ORDER.map((school, index) => [school, id => Math.floor(id / 13) === index + 1, 6]),
        ["death utility", id => CARD_FLAGS[id] & FLAG.DEATH_UTILITY, 4],
        ["level 12", id => id % 13 === 12, 2],
        ["C24", id => CARD_FLAGS[id] & FLAG.C24, 2],
        ["power engine", id => id === 42 || CARD_FLAGS[id] & FLAG.POWER_ENGINE, 2]
      ]) {
        const union = new Set();
        [numeric, enemyNumeric].forEach(index => index.allowed.forEach((allowed, id) => {
          if (allowed && index.cardByGlobalId[id] && id % 13 !== 0 && predicate(id)) union.add(id);
        }));
        if (union.size < minimum || available(numeric, predicate) < minimum / 2
          || available(enemyNumeric, predicate) < minimum / 2) {
          throw new Error(`Tournament pair infeasible: insufficient ${name}.`);
        }
      }
    }
    const acceptPair = baseIds => {
      const powers = committedEnemyPowers || options?.enemyInitialPowers || generateBasePowers(forkRng(), 2, normalizeAbilities(enemyAbilities));
      const found = findTournamentBook(enemyNumeric, powers, new Set(baseIds), 2);
      if (!found) {
        if (constructingPair) return false;
        const error = new Error("Tournament first candidate has no valid complement.");
        error.code = "TOURNAMENT_PAIR_REPAIR";
        throw error;
      }
      complement = found;
      complementPowers = powers;
      return true;
    };
    const playerOptions = {
      cardCount: playerCount,
      ordinal: 1,
      actorClassValue: actorClass(options, "player"),
      abilities: playerAbilities,
      powers: options?.playerInitialPowers,
      restrictedMode: options?.restrictedMode,
      maxGenerationAttempts: paired ? Math.min(Number(options?.maxGenerationAttempts || 2000000), TOURNAMENT_SAMPLING_BUDGET) : options?.maxGenerationAttempts,
      acceptBaseIds: paired ? acceptPair : undefined
    };
    let playerResult;
    if (paired) {
      playerOptions.powers ||= generateBasePowers(rng, 1, normalizeAbilities(playerAbilities));
      try {
        playerResult = generateOne(numeric, rng, playerOptions);
      } catch (error) {
        if (error.code !== "TOURNAMENT_PAIR_REPAIR" && !String(error.message).startsWith("Generazione Astral non riuscita")) throw error;
        committedEnemyPowers = options?.enemyInitialPowers || generateBasePowers(rng, 2, normalizeAbilities(enemyAbilities));
        constructingPair = true;
        const baseIds = findTournamentBook(numeric, playerOptions.powers, new Set(), 1, acceptPair);
        if (!baseIds) throw new Error("Tournament pair infeasible for the generated powers and available pools.");
        playerResult = generateOne(numeric, rng, { ...playerOptions, candidateBaseIds: baseIds, acceptBaseIds: undefined, maxGenerationAttempts: 2000000 });
      }
    } else playerResult = generateOne(numeric, rng, playerOptions);
    const player = appendGuaranteedFormula(playerResult, numeric, options?.playerGuaranteedFormulaId);

    let enemy;
    if (distributionMode === "mirror") {
      const enemyOrdinal = multiplayer ? 1 : 2;
      const enemyPowers = options?.enemyInitialPowers || generateBasePowers(rng, enemyOrdinal, normalizeAbilities(enemyAbilities));
      const enemyBaseIds = player.baseIds.slice(0, enemyCount);
      const enemyMirrorHand = handFromBaseIds(enemyBaseIds, numeric, enemyAbilities);
      enemy = appendGuaranteedFormula({
        hand: enemyMirrorHand,
        powers: enemyPowers,
        baseIds: enemyBaseIds,
        baseCardCount: enemyBaseIds.length,
        finalCardCount: enemyMirrorHand.length,
        generationAttempt: player.generationAttempt,
        bySchool: bySchoolFromBaseIds(enemyBaseIds),
        stats: { ...player.stats, mirrored: true }
      }, numeric, options?.enemyGuaranteedFormulaId);
    } else {
      const enemyOptions = {
        cardCount: enemyCount,
        ordinal: multiplayer ? 1 : 2,
        actorClassValue: actorClass(options, "enemy"),
        abilities: enemyAbilities,
        powers: options?.enemyInitialPowers,
        excludedBaseIds: distributionMode === "arcane" ? new Set(player.baseIds) : undefined,
        restrictedMode: options?.restrictedMode,
        maxGenerationAttempts: paired ? Math.min(Number(options?.maxGenerationAttempts || 2000000), TOURNAMENT_SAMPLING_BUDGET) : options?.maxGenerationAttempts
      };
      if (paired) {
        enemyOptions.powers ||= committedEnemyPowers || generateBasePowers(rng, 2, normalizeAbilities(enemyAbilities));
        // Lookahead must never advance or substitute the canonical RNG stream.
        if (JSON.stringify(enemyOptions.powers) !== JSON.stringify(complementPowers)) {
          throw new Error("Tournament pair powers changed after feasibility validation.");
        }
      }
      let enemyResult;
      try { enemyResult = generateOne(enemyNumeric, rng, enemyOptions); }
      catch (error) {
        if (!paired || !String(error.message).startsWith("Generazione Astral non riuscita")) throw error;
        enemyResult = generateOne(enemyNumeric, rng, { ...enemyOptions, candidateBaseIds: complement, maxGenerationAttempts: 2000000 });
      }
      enemy = appendGuaranteedFormula(enemyResult, enemyNumeric, options?.enemyGuaranteedFormulaId);
    }

    const playerBase = new Set(player.baseIds);
    const enemyBase = new Set(enemy.baseIds);
    const baseOverlap = [...playerBase].filter(id => enemyBase.has(id));

    return cacheSpellbook(key, {
      player: player.hand,
      enemy: enemy.hand,
      playerPowers: player.powers,
      enemyPowers: enemy.powers,
      enemyTalent: options?.enemyTalent || "water",
      seed: rng.seed,
      recovered: true,
      distributionMode,
      diagnostics: [
        { side: "player", distributionMode, baseOverlap: baseOverlap.length, ...player },
        { side: "enemy", distributionMode, baseOverlap: baseOverlap.length, ...enemy }
      ]
    });
  };
  A.getAstralSpellbookCacheStats = function getAstralSpellbookCacheStats() {
    return { ...spellbookCacheStats, size: spellbookCache.size, limit: SPELLBOOK_CACHE_LIMIT };
  };
})(window.Arcane = window.Arcane || {});
