import { formatKickoffTime, teamLabel } from "@/lib/format";
import type { Game, Round, Season } from "@/lib/season";
import { groupPicks, type PickGroup, type Player } from "@/lib/allPicks";

const ROUND_BADGES: Partial<Record<Round, string>> = {
    "cfp-first-round": "CFP First Round",
    "cfp-quarterfinal": "CFP Quarterfinal",
    "cfp-semifinal": "CFP Semifinal",
    "cfp-championship": "CFP Championship",
};

export function GroupRows({ season, groups, total, winner }: { season: Season; groups: PickGroup[]; total: number; winner?: string }) {
    return (
        <div className="space-y-2">
            {groups.map(({ team, players }) => {
                const pct = total ? Math.round((players.length / total) * 100) : 0;
                const won = !!winner && team === winner;
                const lost = !!winner && !won;
                return (
                    <div key={team ?? "__none"} className={lost ? "opacity-60" : ""}>
                        <div className="flex items-baseline justify-between gap-4 text-sm">
                            <span className={`font-medium ${team ? "" : "italic text-zinc-500"} ${won ? "text-green-700 dark:text-green-400" : ""}`}>
                                {won && "✓ "}
                                {team ? teamLabel(season, team) : "No pick"}
                                {won && " (won)"}
                            </span>
                            <span className="shrink-0 tabular-nums text-zinc-500">
                                {players.length} ({pct}%)
                            </span>
                        </div>
                        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
                            <div className={`h-full rounded-full ${won ? "bg-green-600" : lost ? "bg-zinc-400" : "bg-blue-600"}`} style={{ width: `${pct}%` }} />
                        </div>
                        {players.length > 0 && (
                            <div className="mt-1 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                                {players.map((p, i) => (
                                    <span key={p.id}>
                                        {i > 0 && ", "}
                                        <span className={p.isMe ? "font-semibold text-blue-700 dark:text-blue-400" : ""}>
                                            {p.name}
                                            {p.isMe && " (you)"}
                                        </span>
                                    </span>
                                ))}
                            </div>
                        )}
                    </div>
                );
            })}
        </div>
    );
}

export function GamePicksCard({ season, game, players, winner }: { season: Season; game: Game; players: Player[]; winner?: string }) {
    const badge = ROUND_BADGES[game.round];
    return (
        <div className="rounded-lg border border-zinc-300 bg-white p-4 dark:border-zinc-700 dark:bg-zinc-900">
            <div className="mb-1 flex flex-wrap items-baseline justify-between gap-x-4">
                <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">{game.name}</span>
                    {badge && badge !== game.name && (
                        <span className="rounded bg-blue-100 px-1.5 py-0.5 text-xs font-medium text-blue-800 dark:bg-blue-950 dark:text-blue-300">
                            {badge}
                        </span>
                    )}
                </div>
                <div className="text-xs text-zinc-500">
                    {winner && <span className="mr-1 font-semibold text-green-700 dark:text-green-400">Final ·</span>}
                    {formatKickoffTime(game)} · {game.points} pt{game.points === 1 ? "" : "s"}
                </div>
            </div>
            <div className="mb-3 text-xs text-zinc-500">{game.location}</div>
            <GroupRows season={season} groups={groupPicks(game, players)} total={players.length} winner={winner} />
        </div>
    );
}
