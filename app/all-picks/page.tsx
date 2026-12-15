import { auth0 } from "@/lib/auth0";
import { displayName, getAllPicks } from "@/lib/firestore";
import { dateTimeFmt, formatKickoffTime, groupByDay, sortByKickoff, teamLabel } from "@/lib/format";
import { sanitizePicks, type Round, type Season } from "@/lib/season";
import { groupPicks, type PickGroup, type Player } from "@/lib/allPicks";
import Link from "next/link";
import { redirect } from "next/navigation";
import getLatestSeason from "../getLatestSeason";
import getRevealPicks from "../getRevealPicks";

export const dynamic = "force-dynamic";

const ROUND_BADGES: Partial<Record<Round, string>> = {
    "cfp-first-round": "CFP First Round",
    "cfp-quarterfinal": "CFP Quarterfinal",
    "cfp-semifinal": "CFP Semifinal",
    "cfp-championship": "CFP Championship",
};

function GroupRows({ season, groups, total }: { season: Season; groups: PickGroup[]; total: number }) {
    return (
        <div className="space-y-2">
            {groups.map(({ team, players }) => {
                const pct = total ? Math.round((players.length / total) * 100) : 0;
                return (
                    <div key={team ?? "__none"}>
                        <div className="flex items-baseline justify-between gap-4 text-sm">
                            <span className={`font-medium ${team ? "" : "italic text-zinc-500"}`}>
                                {team ? teamLabel(season, team) : "No pick"}
                            </span>
                            <span className="shrink-0 tabular-nums text-zinc-500">
                                {players.length} ({pct}%)
                            </span>
                        </div>
                        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
                            <div className="h-full rounded-full bg-blue-600" style={{ width: `${pct}%` }} />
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

export default async function AllPicks() {
    const season = getLatestSeason();
    // Never reveal anyone's picks while picks can still be changed.
    if (!getRevealPicks(season)) {
        redirect("/");
    }
    const session = await auth0.getSession();
    if (!session) {
        redirect("/");
    }

    const docs = await getAllPicks(season.name);
    const players: Player[] = docs
        .map((d) => ({
            id: d.userId,
            name: displayName(d),
            picks: sanitizePicks(season, d.picks),
            isMe: d.userId === session.user.sub,
        }))
        .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));
    const total = players.length;

    const championship = season.games.find((g) => g.round === "cfp-championship");
    const days = groupByDay(sortByKickoff(season.games));

    return (
        <div className="min-h-screen bg-zinc-50 font-sans text-zinc-900 dark:bg-black dark:text-zinc-100">
            <div className="mx-auto max-w-3xl px-4 py-8">
                <Link href="/" className="text-sm text-blue-700 underline dark:text-blue-400">
                    ← Back to home
                </Link>
                <header className="mb-6 mt-3">
                    <h1 className="text-3xl font-bold">Everyone&apos;s picks</h1>
                    <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
                        {total} player{total === 1 ? "" : "s"} · Picks locked {dateTimeFmt.format(season.submissionDeadline)}
                    </p>
                </header>

                {total === 0 ? (
                    <p>No one submitted picks this season.</p>
                ) : (
                    <>
                        {championship && (
                            <section className="mb-8 rounded-lg border border-blue-300 bg-white p-4 dark:border-blue-800 dark:bg-zinc-900">
                                <h2 className="mb-3 text-lg font-semibold">National champion picks</h2>
                                <GroupRows season={season} groups={groupPicks(championship, players)} total={total} />
                            </section>
                        )}

                        {days.map(({ day, games }) => (
                            <section key={day} className="mb-8">
                                <h2 className="mb-3 border-b border-zinc-300 pb-1 text-lg font-semibold dark:border-zinc-700">
                                    {day}
                                </h2>
                                <div className="grid gap-3">
                                    {games.map((game) => {
                                        const badge = ROUND_BADGES[game.round];
                                        return (
                                            <div
                                                key={game.id}
                                                className="rounded-lg border border-zinc-300 bg-white p-4 dark:border-zinc-700 dark:bg-zinc-900"
                                            >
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
                                                        {formatKickoffTime(game)} · {game.points} pt{game.points === 1 ? "" : "s"}
                                                    </div>
                                                </div>
                                                <div className="mb-3 text-xs text-zinc-500">{game.location}</div>
                                                <GroupRows season={season} groups={groupPicks(game, players)} total={total} />
                                            </div>
                                        );
                                    })}
                                </div>
                            </section>
                        ))}
                    </>
                )}
            </div>
        </div>
    );
}
