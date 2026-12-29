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

// YYYY-MM-DD in Eastern time, so days compare as strings.
const dayKeyFmt = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" });

/** A game day moves to "earlier games" at 3 AM ET the next morning (late games often run past midnight). */
export const DAY_ROLLOVER_HOUR = 3;

/**
 * Splits days (from groupByDay) into today-and-later and earlier days, by Eastern calendar day,
 * where "today" doesn't change until DAY_ROLLOVER_HOUR. Both halves stay in kickoff order.
 */
export function splitPastDays(days: { day: string; games: Game[] }[], now = Date.now()) {
    const today = dayKeyFmt.format(now - DAY_ROLLOVER_HOUR * 60 * 60 * 1000);
    const isPast = (d: { games: Game[] }) => dayKeyFmt.format(d.games[0].time) < today;
    return { upcoming: days.filter((d) => !isPast(d)), past: days.filter(isPast) };
}
