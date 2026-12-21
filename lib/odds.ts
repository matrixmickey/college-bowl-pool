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

/** Count every outcome exactly once this few games are left (2^22 ≈ 4.2M outcomes, about a second). */
export const EXACT_MAX_OPEN_GAMES = 22;

export type OddsResult = { method: "exact" | "simulated"; outcomes: number; odds: Map<string, Odds> };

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

let cache: { key: string; result: OddsResult } | null = null;

/**
 * Each player's chance to win the pool, treating every undecided game as a 50/50 coin flip.
 * Counts every possible outcome exactly when few enough games are left; otherwise simulates.
 * Cached until the results change.
 */
export function computeOdds(season: Season, players: Player[]): OddsResult {
    const results = validResults(season);
    const open = season.games.filter((g) => !results[g.id]).length;
    const exact = open <= EXACT_MAX_OPEN_GAMES;
    const key = JSON.stringify([season.name, results, players.map((p) => [p.id, p.picks]), exact]);
    if (cache?.key === key) return cache.result;
    const result: OddsResult = exact
        ? { method: "exact", outcomes: 2 ** open, odds: exactOdds(season, players, results) }
        : { method: "simulated", outcomes: SIMULATIONS, odds: simulateOdds(season, players, results, SIMULATIONS, hash(key)) };
    cache = { key, result };
    return result;
}

/**
 * Exact: visits every combination of remaining winners once. CFP games are branched in
 * bracket order (later rounds depend on earlier ones); for each CFP outcome, the independent
 * bowl games are walked in Gray-code order so each step flips one game's winner.
 */
export function exactOdds(season: Season, players: Player[], results: Results): Map<string, Odds> {
    const n = players.length;
    const games = [...season.games].sort((a, b) => a.time - b.time);
    const base = new Int32Array(n);
    players.forEach((p, i) => {
        for (const g of games) if (results[g.id] && p.picks[g.id] === results[g.id]) base[i] += g.points;
    });
    const openCfp = games.filter((g) => !results[g.id] && g.round !== "bowl");
    const openBowls = games.filter((g) => !results[g.id] && g.round === "bowl");

    // For each open bowl: points each player gets if team 0 wins vs if team 1 wins.
    const ifA = openBowls.map((g) => Int32Array.from(players, (p) => (p.picks[g.id] === g.teams[0] ? g.points : 0)));
    const ifB = openBowls.map((g) => Int32Array.from(players, (p) => (p.picks[g.id] === g.teams[1] ? g.points : 0)));

    const outright = new Float64Array(n);
    const share = new Float64Array(n);
    const scores = new Int32Array(n);

    const tally = () => {
        let best = -1;
        let count = 0;
        let leader = 0;
        for (let i = 0; i < n; i++) {
            if (scores[i] > best) {
                best = scores[i];
                count = 1;
                leader = i;
            } else if (scores[i] === best) count++;
        }
        if (count === 1) {
            outright[leader]++;
            share[leader]++;
        } else {
            for (let i = 0; i < n; i++) if (scores[i] === best) share[i]++;
        }
    };

    const walkBowls = (cfpPoints: Int32Array) => {
        // Start with team 1 winning every open bowl.
        for (let i = 0; i < n; i++) scores[i] = base[i] + cfpPoints[i];
        for (let j = 0; j < openBowls.length; j++) for (let i = 0; i < n; i++) scores[i] += ifB[j][i];
        const state = new Uint8Array(openBowls.length);
        tally();
        const total = 2 ** openBowls.length;
        for (let k = 1; k < total; k++) {
            const j = 31 - Math.clz32(k & -k); // Gray code: flip the lowest set bit's game
            state[j] ^= 1;
            const add = state[j] ? ifA[j] : ifB[j];
            const sub = state[j] ? ifB[j] : ifA[j];
            for (let i = 0; i < n; i++) scores[i] += add[i] - sub[i];
            tally();
        }
    };

    const sim: Results = { ...results };
    const branchCfp = (idx: number, cfpPoints: Int32Array) => {
        if (idx === openCfp.length) return walkBowls(cfpPoints);
        const game = openCfp[idx];
        for (const team of actualTeams(game, sim)) {
            if (!team) continue;
            sim[game.id] = team;
            const next = cfpPoints.slice();
            players.forEach((p, i) => {
                if (p.picks[game.id] === team) next[i] += game.points;
            });
            branchCfp(idx + 1, next);
        }
        delete sim[game.id];
    };
    branchCfp(0, new Int32Array(n));

    const total = 2 ** (openCfp.length + openBowls.length);
    return new Map(players.map((p, i) => [p.id, { outright: outright[i] / total, share: share[i] / total }]));
}

/** Monte Carlo estimate (used while too many games are left to count exactly). */
export function simulateOdds(season: Season, players: Player[], results: Results, sims: number, seed: number): Map<string, Odds> {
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
    const rand = mulberry32(seed);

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

    return new Map(players.map((p, i) => [p.id, { outright: outright[i] / sims, share: share[i] / sims }]));
}
