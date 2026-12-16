import type { Player } from "@/lib/allPicks";
import type { Season } from "@/lib/season";
import { computeStandings } from "@/lib/standings";

export default function StandingsSection({ season, players }: { season: Season; players: Player[] }) {
    const rows = computeStandings(season, players);
    if (rows.length === 0) return null;
    const decided = rows[0].decided;
    const total = season.games.length;

    return (
        <section>
            <h2 className="mb-1 text-2xl font-bold">Standings</h2>
            <p className="mb-3 text-sm text-zinc-600 dark:text-zinc-400">
                {decided} of {total} games final
            </p>
            <div className="overflow-hidden rounded-lg border border-zinc-300 bg-white dark:border-zinc-700 dark:bg-zinc-900">
                <table className="w-full text-sm">
                    <thead className="bg-zinc-100 text-left text-xs uppercase tracking-wide text-zinc-500 dark:bg-zinc-800">
                        <tr>
                            <th className="px-3 py-2 font-medium">#</th>
                            <th className="px-3 py-2 font-medium">Player</th>
                            <th className="px-3 py-2 text-right font-medium">Pts</th>
                            <th className="px-3 py-2 text-right font-medium">Correct</th>
                            <th className="px-3 py-2 text-right font-medium" title="Most points still possible">Max</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                        {rows.map((row) => (
                            <tr key={row.player.id} className={row.player.isMe ? "bg-blue-50 dark:bg-blue-950" : ""}>
                                <td className="px-3 py-2 tabular-nums text-zinc-500">{row.rank}</td>
                                <td className="px-3 py-2 font-medium">
                                    {row.player.name}
                                    {row.player.isMe && <span className="text-blue-700 dark:text-blue-400"> (you)</span>}
                                </td>
                                <td className="px-3 py-2 text-right font-semibold tabular-nums">{row.points}</td>
                                <td className="px-3 py-2 text-right tabular-nums text-zinc-600 dark:text-zinc-400">
                                    {row.correct}/{row.decided}
                                </td>
                                <td className="px-3 py-2 text-right tabular-nums text-zinc-600 dark:text-zinc-400">{row.maxPossible}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            <p className="mt-2 text-xs text-zinc-500">Max = points so far plus every remaining pick that can still win.</p>
        </section>
    );
}
