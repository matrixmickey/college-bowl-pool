export type Round =
    | "bowl"
    | "cfp-first-round"
    | "cfp-quarterfinal"
    | "cfp-semifinal"
    | "cfp-championship";

export type Game = {
    id: string;
    name: string;
    round: Round;
    points: number;
    /** Kickoff, epoch ms */
    time: number;
    /** True when the kickoff time hasn't been announced (time is a placeholder) */
    timeTbd?: boolean;
    location: string;
    /** Teams already known to be in this game */
    teams: string[];
    /** Games whose winners fill this game's remaining slots (CFP bracket) */
    feeders?: string[];
};

export type Season = {
    name: string;
    submissionDeadline: number;
    /** Everyone's picks are only shown once picks are locked AND this is true. */
    picksRevealed?: boolean;
    cfpSeeds?: Record<string, number>;
    games: Game[];
};

/** gameId -> picked team */
export type Picks = Record<string, string>;

export const ROUND_LABELS: Record<Round, string> = {
    "bowl": "Bowl Games",
    "cfp-first-round": "CFP First Round",
    "cfp-quarterfinal": "CFP Quarterfinals",
    "cfp-semifinal": "CFP Semifinals",
    "cfp-championship": "CFP National Championship",
};

/**
 * The teams a user can choose from in a game. For CFP games that are fed by
 * earlier rounds, the user's own pick in the feeder game fills that slot
 * (or null when they haven't picked it yet).
 */
export function getOptions(game: Game, picks: Picks): (string | null)[] {
    return [
        ...game.teams,
        ...(game.feeders ?? []).map((feederId) => picks[feederId] ?? null),
    ];
}

/**
 * Drops any pick that isn't a valid option, cascading through the bracket so a
 * changed early-round pick invalidates later picks that depended on it.
 */
export function sanitizePicks(season: Season, picks: Picks): Picks {
    const byId = new Map(season.games.map((g) => [g.id, g]));
    const result: Picks = {};
    const visited = new Set<string>();

    const resolve = (gameId: string) => {
        if (visited.has(gameId)) return;
        visited.add(gameId);
        const game = byId.get(gameId);
        if (!game) return;
        for (const feederId of game.feeders ?? []) resolve(feederId);
        const pick = picks[gameId];
        if (typeof pick === "string" && getOptions(game, result).includes(pick)) {
            result[gameId] = pick;
        }
    };

    for (const game of season.games) resolve(game.id);
    return result;
}
