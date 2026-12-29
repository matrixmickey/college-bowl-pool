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
    /** Message from the pool organizer shown at the top of the home page. Blank = hidden. Blank lines start new paragraphs. */
    announcement?: string;
    /** Show the Money box (buy-in and payment details) on the home page. */
    showMoney?: boolean;
    /**
     * Games whose picks may be shown to everyone before picksRevealed. A game is only shown
     * once no one can still change their pick for it (see getEarlyRevealedGames).
     */
    revealedGameIds?: string[];
    /** Final results: gameId -> winning team */
    results?: Record<string, string>;
    cfpSeeds?: Record<string, number>;
    /** Players allowed to keep picking after submissionDeadline (games still lock at kickoff). */
    lateEntries?: LateEntry[];
    games: Game[];
};

export type LateEntry = {
    /** Login email of the player (case-insensitive) */
    email: string;
    /** This player's own pick deadline, epoch ms */
    deadline: number;
    /** Picks entered on the player's behalf. These are locked: the player can't change them. */
    presetPicks?: Picks;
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

export function getLateEntry(season: Season, email?: string | null): LateEntry | undefined {
    if (!email) return undefined;
    const e = email.trim().toLowerCase();
    return season.lateEntries?.find((l) => l.email.trim().toLowerCase() === e);
}

/** The pick deadline for a given player: the season deadline, or later if they have a late entry. */
export function getUserDeadline(season: Season, email?: string | null): number {
    const late = getLateEntry(season, email);
    return late ? Math.max(late.deadline, season.submissionDeadline) : season.submissionDeadline;
}

/** No one can pick or change a game once it has kicked off. */
export function isGameLocked(game: Game, now: number): boolean {
    return now >= game.time;
}

/**
 * Preset picks always win. Otherwise, picks for games that have kicked off come from
 * what was already saved, never from the new submission.
 */
export function applyLocks(season: Season, submitted: Picks, saved: Picks, preset: Picks, now: number): Picks {
    const out: Picks = { ...submitted };
    for (const game of season.games) {
        if (preset[game.id]) {
            out[game.id] = preset[game.id];
            continue;
        }
        if (!isGameLocked(game, now)) continue;
        const kept = saved[game.id] ?? preset[game.id];
        if (kept) out[game.id] = kept;
        else delete out[game.id];
    }
    return sanitizePicks(season, out);
}

/** IDs of games this player can't change: those that have kicked off, plus their preset picks. */
export function getLockedGameIds(season: Season, email?: string | null): string[] {
    const now = Date.now();
    const preset = getLateEntry(season, email)?.presetPicks ?? {};
    return season.games.filter((g) => isGameLocked(g, now) || preset[g.id]).map((g) => g.id);
}

/**
 * Games from revealedGameIds that are safe to show now: the season deadline has passed and
 * every late entrant still picking either has a locked preset pick for it or it has kicked off.
 */
export function getEarlyRevealedGames(season: Season): Game[] {
    const now = Date.now();
    if (now < season.submissionDeadline) return [];
    const openLate = (season.lateEntries ?? []).filter((l) => l.deadline > now);
    return (season.revealedGameIds ?? [])
        .map((id) => season.games.find((g) => g.id === id))
        .filter((g): g is Game => !!g)
        .filter((g) => openLate.every((l) => isGameLocked(g, now) || !!l.presetPicks?.[g.id]))
        .sort((a, b) => a.time - b.time);
}
