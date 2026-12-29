import { auth0 } from "@/lib/auth0";
import { getEarlyRevealedGames, getUserDeadline } from "@/lib/season";
import { dateTimeFmt } from "@/lib/format";
import Link from "next/link";
import getCurrentSeason from "./getCurrentSeason";
import { isAdmin } from "@/lib/admin";
import getAllowPicks from "./getAllowPicks";
import getRevealPicks from "./getRevealPicks";
import { GamePicksCard } from "./GamePicks";
import loadPlayers from "./loadPlayers";
import AllPicksSection from "./AllPicksSection";
import StandingsSection from "./StandingsSection";

export const dynamic = "force-dynamic";

export default async function Home({ searchParams }: { searchParams: Promise<{ saved?: string; email?: string }> }) {
  const { saved, email } = await searchParams;
  const session = await auth0.getSession();

  const season = await getCurrentSeason();
  const allowPicks = getAllowPicks(season);
  const revealPicks = getRevealPicks(season);
  // Late entrants can keep picking after the season-wide deadline.
  const userAllowPicks = !!session && getAllowPicks(season, session.user.email);
  const isLateEntrant = userAllowPicks && !allowPicks;
  // Before the full reveal, show everyone's picks only for games no one can still change.
  const earlyGames = revealPicks ? [] : getEarlyRevealedGames(season);
  // Don't let a Firestore hiccup take down the home page; just skip the section.
  const players = session && (revealPicks || earlyGames.length)
    ? await loadPlayers(season, session.user.sub).catch((err) => {
        console.error("Failed to load picks for home page", err);
        return null;
      })
    : null;

  return (
    <div className="min-h-screen bg-zinc-50 font-sans text-zinc-900 dark:bg-black dark:text-zinc-100">
      <div className="mx-auto max-w-3xl space-y-6 px-4 py-8">
        {isAdmin(session?.user) && (
          <div className="text-right text-sm">
            <Link href="/admin" className="text-blue-700 underline dark:text-blue-400">Admin</Link>
          </div>
        )}

        {season.announcement?.trim() && (
          <section
            aria-label="Message from the organizer"
            className="rounded-lg border-l-4 border-blue-600 bg-white px-4 py-3 shadow-sm dark:bg-zinc-900"
          >
            {season.announcement.trim().split(/\n\s*\n/).map((para, i) => (
              <p key={i} className="whitespace-pre-line [&:not(:first-child)]:mt-2">{para}</p>
            ))}
          </section>
        )}

        <div className={`grid gap-4 ${season.showMoney ? "sm:grid-cols-2" : ""}`}>
          {season.showMoney && (
            <div className="rounded-lg border border-zinc-300 bg-white p-4 dark:border-zinc-700 dark:bg-zinc-900">
              <div className="mb-1 font-semibold">Money:</div>
              <div>Buy in is $10.</div>
              <div>Payment is due by 5:30 PM EST on Tuesday Dec 15th.</div>
              <div>Venmo: @matrixmickey</div>
              <div>Zelle: matrixmickey@gmail.com</div>
            </div>
          )}
          <div className="rounded-lg border border-zinc-300 bg-white p-4 dark:border-zinc-700 dark:bg-zinc-900">
            <div className="mb-1 font-semibold">Points:</div>
            <div>1 point per regular bowl game</div>
            <div>1 point per game in the first playoff round</div>
            <div>2 points per game in the quarterfinals</div>
            <div>3 points per game in the semifinals</div>
            <div>4 points for the championship game</div>
          </div>
        </div>
        <div>Winner takes all. In case of a tie, the winnings will be split evenly.</div>

        {revealPicks && session && players && <StandingsSection season={season} players={players} />}

        {saved && (
          <div
            role="status"
            className={`rounded-md px-4 py-3 text-sm ${
              email === "failed"
                ? "bg-amber-50 text-amber-900 dark:bg-amber-950 dark:text-amber-200"
                : "bg-green-50 text-green-900 dark:bg-green-950 dark:text-green-200"
            }`}
          >
            {email === "failed"
              ? "Your picks were saved, but the confirmation email couldn't be sent."
              : "Your picks were saved. A confirmation email is on its way."}
          </div>
        )}

        {allowPicks &&
        (session
          ? <div><Link href="/picks" className="text-2xl underline">Click here to make or edit your picks</Link> until 5:30 PM EST on Tuesday Dec 15th. You can edit your picks as many times as you wish until then. Each time you save your picks, you will receive a confirmation email.</div>
          : <div>Your picks are due by 5:30 PM EST on Tuesday Dec 15th. Login in the top right corner to make your picks.</div>
        )}

        {isLateEntrant && session && (
          <div><Link href="/picks" className="text-2xl underline">Click here to make or edit your picks</Link> until {dateTimeFmt.format(getUserDeadline(season, session.user.email))}. Games that have already started are locked. Each time you save your picks, you will receive a confirmation email.</div>
        )}

        {!allowPicks && !revealPicks && (
          <div className="rounded-md bg-amber-50 px-4 py-3 text-amber-900 dark:bg-amber-950 dark:text-amber-200">
            Lauren was not given a fair enough amount of time to make her picks (MY BAD), so everyone&apos;s picks (except for tonight&apos;s) will remain secret until she makes hers later this evening. Lauren has already submitted her first two picks for tonight.
          </div>
        )}

        {revealPicks &&
        (session
          ? players
            ? <AllPicksSection season={season} players={players} />
            : <div className="text-sm text-red-600">Couldn&apos;t load everyone&apos;s picks right now. Please refresh to try again.</div>
          : <div>Picks are locked. Login in the top right corner to see everyone&apos;s picks.</div>
        )}

        {allowPicks && (
          <div className="rounded-md bg-blue-50 px-4 py-3 text-sm text-blue-900 dark:bg-blue-950 dark:text-blue-200">
            After picks lock at 5:30 PM EST on Tuesday Dec 15th, this website will display everyone&apos;s picks and up-to-date standings.
          </div>
        )}

        {earlyGames.length > 0 && (
          <section>
            <h2 className="mb-1 text-xl font-semibold">Everyone&apos;s picks for tonight&apos;s games</h2>
            <p className="mb-3 text-sm text-zinc-600 dark:text-zinc-400">All other picks remain secret.</p>
            {session
              ? players
                ? <div className="grid gap-3">
                    {earlyGames.map((game) => (
                      <GamePicksCard key={game.id} season={season} game={game} players={players} />
                    ))}
                  </div>
                : <div className="text-sm text-red-600">Couldn&apos;t load picks right now. Please refresh to try again.</div>
              : <div>Login in the top right corner to see everyone&apos;s picks for tonight&apos;s games.</div>
            }
          </section>
        )}

      </div>
    </div>
  );
}
