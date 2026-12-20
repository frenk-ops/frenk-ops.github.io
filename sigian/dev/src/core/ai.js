(function (A) {
  "use strict";

  function cardUtility(engine, side, move) {
    if (move.type === "pass") return -0.4;
    const card = engine.getCard(side, move.cardId);
    if (!card) return -999;
    const cost = engine.effectiveCost(side, card);
    let score = -cost * 0.18;
    if (card.type === "creature") {
      const enemy = engine.getFighter(engine.getOpponentSide(side));
      const target = enemy.board[move.slot];
      score += card.attack * 1.25 + card.health * 0.62;
      if (!target) score += card.attack * 0.8;
      if (target && card.attack >= target.currentHealth) score += 5 + target.attack * 0.7;
      if (target && card.health <= target.attack) score -= 1.5;
    } else {
      (card.effects || []).forEach(effect => {
        const amount = Number(effect.amount || 0);
        if (effect.action === "damage_enemy_hero") score += amount * 2;
        if (effect.action === "damage_all_enemy_creatures") score += amount * 2.4;
        if (effect.action === "heal_self_hero") score += amount * 1.2;
        if (effect.action === "reduce_strongest_enemy_attack") score += amount * 1.3;
        if (effect.action === "buff_strongest_ally_health") score += amount;
      });
    }
    return score;
  }

  function resolveSimulation(engine, side) {
    while (!engine.state.gameOver) {
      const step = engine.attackNext(side);
      if (!step.ok || step.done) break;
    }
    engine.finishAttack(side);
  }

  function simulateMove(engine, side, move) {
    const clone = engine.clone();
    const result = clone.playMove(side, move);
    if (!result.ok) return { score: -9999, engine: clone };
    resolveSimulation(clone, side);
    return { score: clone.evaluate(side), engine: clone };
  }

  function opponentReplyPenalty(simulation, side, depth, difficulty, rng) {
    if (depth < 2 || simulation.state.gameOver) return 0;
    const opponent = simulation.getOpponentSide(side);
    if (opponent === "enemy" && simulation.state.phase === A.PHASES.ENEMY_THINK) simulation.beginEnemyPlay();
    if (opponent === "player" && simulation.state.phase !== A.PHASES.PLAYER_SELECT) return 0;

    const replies = simulation.legalMoves(opponent)
      .map(move => ({ move, base: cardUtility(simulation, opponent, move) }))
      .sort((a, b) => b.base - a.base)
      .slice(0, difficulty.candidateLimit);

    let best = -Infinity;
    replies.forEach(entry => {
      const clone = simulation.clone();
      if (opponent === "player" && entry.move.type === "play") {
        clone.state.phase = A.PHASES.PLAYER_TARGET;
        clone.state.pendingCardId = entry.move.cardId;
        const result = clone.playSelected(entry.move.slot, entry.move.targets);
        if (!result.ok) return;
      } else {
        const result = clone.playMove(opponent, entry.move);
        if (!result.ok) return;
      }
      resolveSimulation(clone, opponent);
      best = Math.max(best, clone.evaluate(opponent));
    });
    return Number.isFinite(best) ? best * 0.55 : 0;
  }

  // Keep the seeded decision unless it loses during the acting side's own turn.
  function avoidImmediateLoss(engine, side, chosen, alternatives) {
    if (!A.isSigianGrimorio65Engine?.(engine)) return chosen;
    const opponent = engine.getOpponentSide(side);
    let fallback;
    for (const move of [chosen, ...alternatives.filter(m => m !== chosen)]) {
      const probe = engine.clone();
      if (!probe.playMove(side, move).ok) continue;
      resolveSimulation(probe, side);
      if (probe.state.winner === opponent) continue;
      if (move === chosen || probe.state.gameOver) return move;
      fallback ??= move;
      // Only after an immediate loss, check whether passing into the
      // opponent's existing attacks would also lose without another card.
      if (opponent === "enemy") probe.beginEnemyPlay();
      if (!probe.playMove(opponent, { type: "pass" }).ok) continue;
      resolveSimulation(probe, opponent);
      if (probe.state.winner !== opponent) return move;
    }
    return fallback || chosen;
  }

  // Compare legal choices at the same horizon, including the first attack
  // after summoning sickness. Future passes are projections, not AI replies.
  function intermediateUtility(engine, side, move) {
    const probe = engine.clone();
    const opponent = engine.getOpponentSide(side);
    for (const [step, actor] of [side, opponent, side].entries()) {
      if (actor === "enemy" && probe.state.phase === A.PHASES.ENEMY_THINK) probe.beginEnemyPlay();
      const action = step === 0 ? move : { type: "pass" };
      if (!probe.playMove(actor, action).ok) return -Infinity;
      resolveSimulation(probe, actor);
      if (probe.state.gameOver) {
        if (probe.state.winner === side) return Number.MAX_SAFE_INTEGER;
        if (probe.state.winner === opponent) return Number.MIN_SAFE_INTEGER;
        return 0;
      }
    }
    return probe.evaluate(side);
  }

  function utility(engine, side, move, difficulty) {
    return difficulty.id === "intermediate" && A.isSigianGrimorio65Engine?.(engine)
      ? intermediateUtility(engine, side, move)
      : cardUtility(engine, side, move);
  }

  A.chooseAiMove = function chooseAiMove(engine, side, difficultyId, seedSuffix) {
    const difficulty = A.DIFFICULTIES[difficultyId] || A.DIFFICULTIES.intermediate;
    const rng = A.createRng(`${engine.state.seed}-${engine.state.round}-${side}-${seedSuffix || difficultyId}`);
    const moves = engine.legalMoves(side);
    if (!moves.length) return { type: "pass" };
    if (difficulty.id === "novice") {
      const chosen = rng.pick(moves);
      const start = moves.indexOf(chosen);
      return avoidImmediateLoss(engine, side, chosen, moves.slice(start).concat(moves.slice(0, start)));
    }

    const ranked = moves.map(move => {
      const immediate = utility(engine, side, move, difficulty);
      let score = immediate;
      if (difficulty.searchDepth > 0) {
        const simulated = simulateMove(engine, side, move);
        score += simulated.score;
        score -= opponentReplyPenalty(simulated.engine, side, difficulty.searchDepth, difficulty, rng);
      }
      score += rng.next() * 0.015;
      return { move, score };
    }).sort((a, b) => b.score - a.score);

    const candidates = ranked.slice(0, Math.min(difficulty.candidateLimit, ranked.length));
    if (difficulty.id === "intermediate" && A.isSigianGrimorio65Engine?.(engine)
        && candidates[0].score === Number.MAX_SAFE_INTEGER) return candidates[0].move;
    let index = 0;
    if (difficulty.errorRate > 0 && rng.next() < difficulty.errorRate && candidates.length > 1) {
      index = 1 + rng.int(candidates.length - 1);
    }
    const chosen = candidates[index].move;
    return difficulty.id === "intermediate"
      ? avoidImmediateLoss(engine, side, chosen, ranked.map(entry => entry.move))
      : chosen;
  };

  A.scoreAiMoves = function scoreAiMoves(engine, side, difficultyId) {
    const difficulty = A.DIFFICULTIES[difficultyId] || A.DIFFICULTIES.intermediate;
    return engine.legalMoves(side).map(move => ({
      move,
      score: utility(engine, side, move, difficulty)
    })).sort((a, b) => b.score - a.score).slice(0, difficulty.candidateLimit);
  };
})(window.Arcane = window.Arcane || {});
