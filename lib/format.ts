import type { Game, Season } from "./season";

// Fixed time zone so server and client render identical text.
const TZ = "America/New_York";

export const dayFmt = new Intl.DateTimeFormat("en-US", { timeZone: TZ, weekday: "long", month: "long", day: "numeric" });
export const dateFmt = new Intl.DateTimeFormat("en-US", { timeZone: TZ, weekday: "short", month: "short", day: "numeric" });
export const dateTimeFmt = new Intl.DateTimeFormat("en-US", {
    timeZone: TZ, weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short",
});
export const timeFmt = new Intl.DateTimeFormat("en-US", { timeZone: TZ, hour: "numeric", minute: "2-digit", timeZoneName: "short" });

export function formatKickoffTime(game: Game) {
    return game.timeTbd ? "Time TBA" : timeFmt.format(game.time);
}

export function formatKickoff(game: Game) {
    return game.timeTbd ? `${dateFmt.format(game.time)} · Time TBA` : dateTimeFmt.format(game.time);
}

/** Team name with CFP seed prefix, e.g. "(1) Georgia". */
export function teamLabel(season: Season, team: string) {
    const seed = season.cfpSeeds?.[team];
    return seed ? `(${seed}) ${team}` : team;
}

export function sortByKickoff(games: Game[]) {
    return [...games].sort((a, b) => a.time - b.time || a.name.localeCompare(b.name));
}

/** Groups games (already sorted) by Eastern calendar day. */
export function groupByDay(games: Game[]) {
    const days: { day: string; games: Game[] }[] = [];
    for (const game of games) {
        const day = dayFmt.format(game.time);
        if (days.at(-1)?.day === day) days.at(-1)!.games.push(game);
        else days.push({ day, games: [game] });
    }
    return days;
}
