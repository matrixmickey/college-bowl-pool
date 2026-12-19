import type { Game, Season } from "./season";
import type { Player } from "./allPicks";

/** gameId -> winning team */
export type Results = Record<string, string>;

/** The teams actually in a game: known teams plus the real winners of its feeder games (null = TBD). */
export function actualTeams(game: Game, results: Results): (string | null)[] {
    return [...game.teams, ...(game.feeders ?? []).map((id) => results[id] ?? null)];
}

/** Results that name a team actually playing in that game; anything else is ignored. */
export function validResults(season: Season): Results {
    return sanitizeResults(season, season.results ?? {});
}

/**
 * Keeps only results naming a team that actually played in that game. Cascades through the
 * bracket, so changing an earlier result drops later results that no longer make sense.
 */
export function sanitizeResults(season: Season, raw: Results): Results {
    const out: Results = {};
    // Games are processed in kickoff order so feeder results are known first.
    for (const game of [...season.games].sort((a, b) => a.time - b.time)) {
        const winner = raw[game.id];
        if (winner && actualTeams(game, out).includes(winner)) out[game.id] = winner;
    }
    return out;
}

export type StandingRow = {
    player: Player;
    rank: number;
    points: number;
    correct: number;
    decided: number;
    maxPossible: number;
};

export function computeStandings(season: Season, players: Player[]): StandingRow[] {
    const results = validResults(season);
    const decidedGames = season.games.filter((g) => results[g.id]);

    // Teams that have lost can't win any later game.
    const eliminated = new Set<string>();
    for (const game of decidedGames) {
        for (const team of actualTeams(game, results)) {
            if (team && team !== results[game.id]) eliminated.add(team);
        }
    }

    const rows = players.map((player) => {
        let points = 0;
        let correct = 0;
        let stillPossible = 0;
        for (const game of season.games) {
            const pick = player.picks[game.id];
            if (!pick) continue;
            const winner = results[game.id];
            if (winner) {
                if (pick === winner) {
                    points += game.points;
                    correct++;
                }
            } else if (!eliminated.has(pick)) {
                stillPossible += game.points;
            }
        }
        return { player, points, correct, decided: decidedGames.length, maxPossible: points + stillPossible, rank: 0 };
    });

    rows.sort(
        (a, b) =>
            b.points - a.points ||
            b.maxPossible - a.maxPossible ||
            a.player.name.localeCompare(b.player.name, undefined, { sensitivity: "base" }),
    );
    // Standard competition ranking: ties share a rank (1, 1, 3).
    rows.forEach((row, i) => {
        row.rank = i > 0 && rows[i - 1].points === row.points ? rows[i - 1].rank : i + 1;
    });
    return rows;
}
