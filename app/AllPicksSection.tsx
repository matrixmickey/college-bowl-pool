import { groupByDay, sortByKickoff } from "@/lib/format";
import type { Player } from "@/lib/allPicks";
import type { Season } from "@/lib/season";
import { validResults } from "@/lib/standings";
import { GamePicksCard } from "./GamePicks";

/** Everyone's picks for every game, in kickoff order. */
export default function AllPicksSection({ season, players }: { season: Season; players: Player[] }) {
    const total = players.length;
    if (total === 0) return <p>No one submitted picks this season.</p>;

    const results = validResults(season);
    const days = groupByDay(sortByKickoff(season.games));

    return (
        <section>
            <h2 className="mb-1 text-2xl font-bold">Everyone&apos;s picks</h2>
            <p className="mb-4 text-sm text-zinc-600 dark:text-zinc-400">
                {total} player{total === 1 ? "" : "s"}
            </p>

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
