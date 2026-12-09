(function (A) {
  'use strict';
  A.prepareSigianDevMatchup = function (data, compiledCards, handle, player, enemy, seed) {
    const labels = { classic: 'Classico', hybrid20: 'HYBRID20', sigian20: 'SIGIAN20' };
    const native = A.getCardSet('astral-original');
    let classic;
    function hand(side, id) {
      if (!Object.hasOwn(labels, id)) throw Error('Grimorio DEV sconosciuto');
      if (id === 'classic') {
        classic ??= A.generateRecoveredAstralHands(native, {
          seed, mode: 'duel', distributionMode: 'free', enemyDifficulty: 'advanced'
        });
        return classic[side].map(A.normalizeCard);
      }
      const byId = new Map([...compiledCards, ...native.map(A.normalizeCard)].map(card => [card.id, card]));
      return data.decks[id].map(cardId => {
        const card = byId.get(cardId);
        if (!card) throw Error('Formula DEV mancante: ' + cardId);
        return card;
      });
    }

    const hands = { player: hand('player', player), enemy: hand('enemy', enemy) };
    const cards = [...new Map([...hands.player, ...hands.enemy].map(card => [card.id, card])).values()];
    const legacyIds = cards.filter(card => card.id.startsWith('astral_')).map(card => card.id).sort();
    const newIds = cards.filter(card => !card.id.startsWith('astral_')).map(card => card.id).sort();
    const gameplayProfile = A.getSigianExecutableGrimorio65Profile();
    const experimentalContext = legacyIds.length
      ? A.createSigianHybridGameplayContext(handle, gameplayProfile, {
        schemaVersion: 1, id: 'dev-matchup', version: 1, newIds, legacyIds
      })
      : A.createSigianGameplayContext(handle, gameplayProfile);
    return { hands, cards, options: { gameplayProfile, experimentalContext },
      label: labels[player] + ' vs ' + labels[enemy] };
  };
})(window.Arcane);
