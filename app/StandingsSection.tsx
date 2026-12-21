import type { Player } from "@/lib/allPicks";
import { computeOdds, EXACT_MAX_OPEN_GAMES } from "@/lib/odds";
import type { Season } from "@/lib/season";
import { computeStandings, type StandingRow } from "@/lib/standings";

function formatPct(p: number, row: StandingRow, leaderPoints: number, exact: boolean) {
    if (p >= 1) return "100%";
    if (p > 0) return p < 0.001 ? "<0.1%" : `${(p * 100).toFixed(1)}%`;
    // An exact 0 is certain. A simulated 0 is only certain if they can't catch the leader at all.
    return exact || row.maxPossible < leaderPoints ? "0%" : "<0.1%";
}

export default function StandingsSection({ season, players }: { season: Season; players: Player[] }) {
    const rows = computeStandings(season, players);
    if (rows.length === 0) return null;
    const { method, outcomes, odds } = computeOdds(season, players);
    const exact = method === "exact";
    const decided = rows[0].decided;
    const total = season.games.length;
    const leaderPoints = rows[0].points;
    const cell = "px-2 py-2 sm:px-3";

    return (
        <section>
            <h2 className="mb-1 text-2xl font-bold">Standings</h2>
            <p className="mb-3 text-sm text-zinc-600 dark:text-zinc-400">
                {decided} of {total} games final
            </p>
            <div className="overflow-x-auto rounded-lg border border-zinc-300 bg-white dark:border-zinc-700 dark:bg-zinc-900">
                <table className="w-full text-sm">
                    <thead className="bg-zinc-100 text-left text-xs uppercase tracking-wide text-zinc-500 dark:bg-zinc-800">
                        <tr>
                            <th className={`${cell} font-medium`}>#</th>
                            <th className={`${cell} font-medium`}>Player</th>
                            <th className={`${cell} text-right font-medium`}>Pts</th>
                            <th className={`${cell} hidden text-right font-medium sm:table-cell`}>Correct</th>
                            <th className={`${cell} text-right font-medium`} title="Most points still possible">Max</th>
                            <th className={`${cell} text-right font-medium`} title="Chance of finishing alone in first">Win</th>
                            <th className={`${cell} text-right font-medium`} title="Chance of finishing first, alone or tied">Share</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                        {rows.map((row) => {
                            const o = odds.get(row.player.id) ?? { outright: 0, share: 0 };
                            return (
                                <tr key={row.player.id} className={row.player.isMe ? "bg-blue-50 dark:bg-blue-950" : ""}>
                                    <td className={`${cell} tabular-nums text-zinc-500`}>{row.rank}</td>
                                    <td className={`${cell} font-medium`}>
                                        {row.player.name}
                                        {row.player.isMe && <span className="text-blue-700 dark:text-blue-400"> (you)</span>}
                                    </td>
                                    <td className={`${cell} text-right font-semibold tabular-nums`}>{row.points}</td>
                                    <td className={`${cell} hidden text-right tabular-nums text-zinc-600 sm:table-cell dark:text-zinc-400`}>
                                        {row.correct}/{row.decided}
                                    </td>
                                    <td className={`${cell} text-right tabular-nums text-zinc-600 dark:text-zinc-400`}>{row.maxPossible}</td>
                                    <td className={`${cell} text-right tabular-nums`}>{formatPct(o.outright, row, leaderPoints, exact)}</td>
                                    <td className={`${cell} text-right tabular-nums`}>{formatPct(o.share, row, leaderPoints, exact)}</td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
            <div className="mt-2 space-y-1 text-xs text-zinc-500">
                <p>Max = points so far plus every remaining pick that can still win.</p>
                <p>
                    Win = chance of finishing alone in first. Share = chance of finishing first, alone or tied. Every
                    remaining game is treated as a 50/50 coin flip.{" "}
                    {exact
                        ? `Exact: counts all ${outcomes.toLocaleString("en-US")} possible outcomes.`
                        : `Estimated from ${outcomes.toLocaleString("en-US")} simulated seasons for now; switches to an exact count of every possible outcome once ${EXACT_MAX_OPEN_GAMES} or fewer games are left.`}
                </p>
            </div>
        </section>
    );
}
