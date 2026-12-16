import { groupByDay, sortByKickoff } from "@/lib/format";
import { groupPicks, type Player } from "@/lib/allPicks";
import type { Season } from "@/lib/season";
import { validResults } from "@/lib/standings";
import { GamePicksCard, GroupRows } from "./GamePicks";

/** Everyone's picks: champion breakdown, then every game in kickoff order. */
export default function AllPicksSection({ season, players }: { season: Season; players: Player[] }) {
    const total = players.length;
    if (total === 0) return <p>No one submitted picks this season.</p>;

    const results = validResults(season);
    const championship = season.games.find((g) => g.round === "cfp-championship");
    const days = groupByDay(sortByKickoff(season.games));

    return (
        <section>
            <h2 className="mb-1 text-2xl font-bold">Everyone&apos;s picks</h2>
            <p className="mb-4 text-sm text-zinc-600 dark:text-zinc-400">
                {total} player{total === 1 ? "" : "s"}
            </p>

            {championship && (
                <div className="mb-8 rounded-lg border border-blue-300 bg-white p-4 dark:border-blue-800 dark:bg-zinc-900">
                    <h3 className="mb-3 text-lg font-semibold">National champion picks</h3>
                    <GroupRows season={season} groups={groupPicks(championship, players)} total={total} winner={results[championship.id]} />
                </div>
            )}

            {days.map(({ day, games }) => (
                <div key={day} className="mb-8">
                    <h3 className="mb-3 border-b border-zinc-300 pb-1 text-lg font-semibold dark:border-zinc-700">{day}</h3>
                    <div className="grid gap-3">
                        {games.map((game) => (
                            <GamePicksCard key={game.id} season={season} game={game} players={players} winner={results[game.id]} />
                        ))}
                    </div>
                </div>
            ))}
        </section>
    );
}
