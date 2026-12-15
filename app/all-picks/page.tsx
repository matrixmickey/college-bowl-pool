import { auth0 } from "@/lib/auth0";
import { dateTimeFmt, groupByDay, sortByKickoff } from "@/lib/format";
import { groupPicks } from "@/lib/allPicks";
import { GamePicksCard, GroupRows } from "../GamePicks";
import loadPlayers from "../loadPlayers";
import Link from "next/link";
import { redirect } from "next/navigation";
import getLatestSeason from "../getLatestSeason";
import getRevealPicks from "../getRevealPicks";

export const dynamic = "force-dynamic";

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

    const players = await loadPlayers(season, session.user.sub);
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
                                    {games.map((game) => (
                                        <GamePicksCard key={game.id} season={season} game={game} players={players} />
                                    ))}
                                </div>
                            </section>
                        ))}
                    </>
                )}
            </div>
        </div>
    );
}
