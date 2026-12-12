import { getOptions, type Picks, type Season } from "@/lib/season";
import { dateTimeFmt, formatKickoffTime, groupByDay, sortByKickoff, teamLabel } from "@/lib/format";

type Props = {
    season: Season;
    picks: Picks;
    updatedAt: number;
    allowPicks: boolean;
};

export default function PicksSummary({ season, picks, updatedAt, allowPicks }: Props) {
    const total = season.games.length;
    const count = season.games.filter((g) => picks[g.id]).length;
    const missing = total - count;
    const championGame = season.games.find((g) => g.round === "cfp-championship");
    const champion = championGame && picks[championGame.id];
    const days = groupByDay(sortByKickoff(season.games));
    const label = (team: string) => teamLabel(season, team);

    return (
        <section className="rounded-lg border border-zinc-300 bg-white p-4 dark:border-zinc-700 dark:bg-zinc-900">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                <h2 className="text-xl font-semibold">Your picks</h2>
                <span className="text-sm text-zinc-500">
                    {count}/{total} picked · Last saved {dateTimeFmt.format(updatedAt)}
                </span>
            </div>

            {champion && (
                <p className="mt-3 rounded-md bg-blue-50 px-3 py-2 text-sm dark:bg-blue-950">
                    National champion: <span className="font-semibold">{label(champion)}</span>
                </p>
            )}
            {missing > 0 && (
                <p className="mt-3 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200">
                    {missing} game{missing === 1 ? " still needs" : "s still need"} a pick
                    {allowPicks ? ". Unpicked games earn no points." : "."}
                </p>
            )}

            <div className="mt-4 space-y-4">
                {days.map(({ day, games }) => (
                    <div key={day}>
                        <h3 className="mb-1 text-sm font-semibold text-zinc-500">{day}</h3>
                        <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
                            {games.map((game) => {
                                const pick = picks[game.id];
                                const matchup = getOptions(game, picks).map((t) => (t ? label(t) : "TBD")).join(" vs. ");
                                return (
                                    <li key={game.id} className="flex items-baseline justify-between gap-4 py-1.5 text-sm">
                                        <div className="min-w-0">
                                            <div className="font-medium">{game.name}</div>
                                            <div className="text-xs text-zinc-500">
                                                {matchup} · {formatKickoffTime(game)} · {game.points} pt{game.points === 1 ? "" : "s"}
                                            </div>
                                        </div>
                                        <div className={`shrink-0 text-right font-semibold ${pick ? "" : "text-amber-600"}`}>
                                            {pick ? label(pick) : "No pick"}
                                        </div>
                                    </li>
                                );
                            })}
                        </ul>
                    </div>
                ))}
            </div>
        </section>
    );
}
