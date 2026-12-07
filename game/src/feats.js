// The 24 season feats: counters fed by real match events, never typed in by hand.
export const FEATS = [
  { id: 'first-blood', name: 'First Blood', desc: 'Score your first league goal', metric: 'goals', need: 1 },
  { id: 'five-star-finisher', name: 'Five-Star Finisher', desc: 'Score five league goals', metric: 'goals', need: 5 },
  { id: 'hat-trick-hero', name: 'Hat-Trick Hero', desc: 'One player scores three in a match', metric: 'hatTricks', need: 1 },
  { id: 'clean-sheet', name: 'Clean Sheet', desc: 'Win a match without conceding', metric: 'cleanSheets', need: 1 },
  { id: 'iron-wall', name: 'Iron Wall', desc: 'Win ten tackles in the season', metric: 'tackles', need: 10 },
  { id: 'wall-builder', name: 'Wall Builder', desc: 'Complete three Fenwick Walls', metric: 'move:fenwick-wall', need: 3 },
  { id: 'tide-turner', name: 'Tide Turner', desc: 'Complete three Tide Switches', metric: 'move:tide-switch', need: 3 },
  { id: 'one-two-touch', name: 'One-Two Touch', desc: 'Complete five Harbour One-Twos', metric: 'move:one-two', need: 5 },
  { id: 'cross-king', name: 'Cross King', desc: 'Complete five Lantern Crosses', metric: 'move:lantern-cross', need: 5 },
  { id: 'header-hero', name: 'Header Hero', desc: 'Score a Pierhead Header', metric: 'move:pierhead-header', need: 1 },
  { id: 'lob-master', name: 'Lob Master', desc: 'Score two Last-Light Lobs', metric: 'move:last-light-lob', need: 2 },
  { id: 'surge-scorer', name: 'Surge Scorer', desc: 'Score a Full-Tide Surge', metric: 'move:full-tide-surge', need: 1 },
  { id: 'counter-punch', name: 'Counter Punch', desc: 'Complete three Gullwatch Counters', metric: 'move:gullwatch-counter', need: 3 },
  { id: 'press-gang', name: 'Press Gang', desc: 'Win eight presses high up the pitch', metric: 'pressesWon', need: 8 },
  { id: 'triangle-maker', name: 'Triangle Maker', desc: 'Complete three Brinepool Triangles', metric: 'move:brinepool-triangle', need: 3 },
  { id: 'kettle-turner', name: 'Kettle Turner', desc: 'Complete three Kettle Turns', metric: 'move:kettle-turn', need: 3 },
  { id: 'slide-tackler', name: 'Slide Tackler', desc: 'Win three Saltmarsh Slides', metric: 'move:saltmarsh-slide', need: 3 },
  { id: 'move-master', name: 'Move Master', desc: 'Complete twelve named moves in all', metric: 'moves', need: 12 },
  { id: 'full-set', name: 'Full Set', desc: 'Complete every one of the 12 moves', metric: 'distinctMoves', need: 12 },
  { id: 'pass-master', name: 'Pass Master', desc: 'Complete 150 passes in the season', metric: 'passesDone', need: 150 },
  { id: 'sharp-shooter', name: 'Sharp Shooter', desc: 'Put 20 shots on target', metric: 'shotsOnTarget', need: 20 },
  { id: 'comeback-kid', name: 'Comeback Kid', desc: 'Win a match after trailing', metric: 'comebacks', need: 1 },
  { id: 'cup-lifter', name: 'Cup Lifter', desc: 'Win the harbour cup final', metric: 'cupWins', need: 1 },
  { id: 'harbour-champion', name: 'Harbour Champion', desc: 'Finish top of the Tideline League', metric: 'titles', need: 1 },
];

export function createAggregates() {
  return {
    goals: 0, wins: 0, cleanSheets: 0, tackles: 0, moves: 0,
    hatTricks: 0, pressesWon: 0, passesDone: 0, shotsOnTarget: 0,
    comebacks: 0, cupWins: 0, titles: 0, matches: 0, moveCounts: {},
  };
}

export function metricValue(agg, metric) {
  if (!agg) return 0;
  if (metric.startsWith('move:')) return agg.moveCounts?.[metric.slice(5)] ?? 0;
  if (metric === 'distinctMoves') return Object.values(agg.moveCounts ?? {}).filter((count) => count > 0).length;
  return agg[metric] ?? 0;
}

export function featProgress(feat, agg) {
  return Math.min(metricValue(agg, feat.metric), feat.need);
}

export function unlockedFeats(agg) {
  return FEATS.filter((feat) => metricValue(agg, feat.metric) >= feat.need).map((feat) => feat.id);
}

export function featCount(agg) {
  return unlockedFeats(agg).length;
}
