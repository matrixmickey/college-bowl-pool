import type { Season } from "./season";
import type { Player } from "./allPicks";
import { actualTeams, validResults, type Results } from "./standings";

export type Odds = {
    /** Chance of finishing alone in first place (0-1) */
    outright: number;
    /** Chance of finishing first, alone or tied (0-1) */
    share: number;
};

export const SIMULATIONS = 50_000;

/** Small fast seeded PRNG so the same inputs always give the same numbers (no jitter on refresh). */
function mulberry32(seed: number) {
    return () => {
        seed |= 0;
        seed = (seed + 0x6d2b79f5) | 0;
        let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

function hash(s: string) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
    return h >>> 0;
}

let cache: { key: string; odds: Map<string, Odds> } | null = null;

/**
 * Monte Carlo estimate of each player's chance to win the pool, treating every undecided
 * game as a 50/50 coin flip. CFP matchups follow each simulated season's earlier results.
 */
export function computeOdds(season: Season, players: Player[], sims = SIMULATIONS): Map<string, Odds> {
    const results = validResults(season);
    const key = JSON.stringify([season.name, results, players.map((p) => [p.id, p.picks]), sims]);
    if (cache?.key === key) return cache.odds;

    const games = [...season.games].sort((a, b) => a.time - b.time);
    const n = players.length;

    // Points already locked in from decided games.
    const base = players.map((p) =>
        games.reduce((sum, g) => sum + (results[g.id] && p.picks[g.id] === results[g.id] ? g.points : 0), 0),
    );
    const open = games.filter((g) => !results[g.id]);
    // For each open game: team -> indices of players who picked it (avoids string compares in the hot loop).
    const pickersByGame = open.map((g) => {
        const m = new Map<string, number[]>();
        players.forEach((p, i) => {
            const t = p.picks[g.id];
            if (t) m.set(t, [...(m.get(t) ?? []), i]);
        });
        return m;
    });

    const outright = new Array<number>(n).fill(0);
    const share = new Array<number>(n).fill(0);
    const scores = new Array<number>(n);
    const rand = mulberry32(hash(key));

    for (let s = 0; s < sims; s++) {
        const sim: Results = { ...results };
        for (let i = 0; i < n; i++) scores[i] = base[i];
        for (let g = 0; g < open.length; g++) {
            const game = open[g];
            const teams = actualTeams(game, sim);
            // Feeders are earlier games, so both teams are known by now.
            const winner = rand() < 0.5 ? teams[0] : teams[1];
            if (!winner) continue;
            sim[game.id] = winner;
            const pickers = pickersByGame[g].get(winner);
            if (pickers) for (const i of pickers) scores[i] += game.points;
        }
        let best = -1;
        let count = 0;
        for (let i = 0; i < n; i++) {
            if (scores[i] > best) {
                best = scores[i];
                count = 1;
            } else if (scores[i] === best) count++;
        }
        for (let i = 0; i < n; i++) {
            if (scores[i] === best) {
                share[i]++;
                if (count === 1) outright[i]++;
            }
        }
    }

    const odds = new Map(players.map((p, i) => [p.id, { outright: outright[i] / sims, share: share[i] / sims }]));
    cache = { key, odds };
    return odds;
}
