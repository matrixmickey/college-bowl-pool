"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { getOptions, sanitizePicks, type Game, type Picks, type Round, type Season } from "@/lib/season";
import { dateTimeFmt, formatKickoffTime, groupByDay, sortByKickoff, teamLabel } from "@/lib/format";
import { savePicks } from "./actions";

const ROUND_BADGES: Partial<Record<Round, string>> = {
    "cfp-first-round": "CFP First Round",
    "cfp-quarterfinal": "CFP Quarterfinal",
    "cfp-semifinal": "CFP Semifinal",
    "cfp-championship": "CFP Championship",
};

type Props = {
    season: Season;
    initialPicks: Picks;
    /** Games that had kicked off when the page loaded (the server enforces this on save too) */
    lockedGameIds: string[];
    /** This player's pick deadline */
    deadline: number;
    userName: string | null;
};

export default function PicksForm({ season, initialPicks, lockedGameIds, deadline, userName }: Props) {
    const router = useRouter();
    const [picks, setPicksState] = useState<Picks>(initialPicks);
    const [error, setError] = useState<string | null>(null);
    const [leaving, setLeaving] = useState(false);
    const [isSaving, startSaving] = useTransition();
    const busy = isSaving || leaving;

    const locked = useMemo(() => new Set(lockedGameIds), [lockedGameIds]);
    const gamesById = useMemo(() => new Map(season.games.map((g) => [g.id, g])), [season]);
    const days = useMemo(() => groupByDay(sortByKickoff(season.games)), [season]);
    const totalGames = season.games.length;
    const pickedCount = Object.keys(picks).length;
    const dirty = JSON.stringify(sortKeys(picks)) !== JSON.stringify(sortKeys(initialPicks));

    useEffect(() => {
        if (!dirty || leaving) return;
        const warn = (e: BeforeUnloadEvent) => e.preventDefault();
        window.addEventListener("beforeunload", warn);
        return () => window.removeEventListener("beforeunload", warn);
    }, [dirty, leaving]);

    function choose(game: Game, team: string) {
        if (locked.has(game.id)) return;
        setError(null);
        setPicksState((prev) => {
            const next = { ...prev };
            if (next[game.id] === team) delete next[game.id];
            else next[game.id] = team;
            // Clears later-round picks that no longer follow from this one.
            return sanitizePicks(season, next);
        });
    }

    function save() {
        startSaving(async () => {
            setError(null);
            const result = await savePicks(picks);
            if (result.ok) {
                setLeaving(true);
                router.push(result.emailSent ? "/?saved=1" : "/?saved=1&email=failed");
            } else {
                setError(result.error);
            }
        });
    }

    function cancel() {
        setLeaving(true);
        router.push("/");
    }

    const label = (team: string) => teamLabel(season, team);

    function placeholderLabel(feederId: string) {
        const feeder = gamesById.get(feederId);
        if (!feeder) return "TBD";
        if (feeder.round === "cfp-first-round") {
            return `Pick ${feeder.teams.map(label).join(" / ")} winner`;
        }
        return `Pick ${feeder.name} winner`;
    }

    return (
        <div className="mx-auto max-w-3xl px-4 pb-32 pt-8">
            <header className="mb-8">
                <h1 className="text-3xl font-bold">{season.name} Bowl Pool</h1>
                <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
                    {userName && <>Picking as <span className="font-medium">{userName}</span> · </>}
                    Picks lock {dateTimeFmt.format(deadline)}
                </p>
                <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
                    Pick a winner for every game. Playoff picks carry forward: your later-round options are the teams you
                    picked to advance.
                </p>
                <div className="mt-4 rounded-lg border border-zinc-300 bg-white p-4 text-sm dark:border-zinc-700 dark:bg-zinc-900">
                    <div className="mb-1 font-semibold">Points:</div>
                    <div>1 point per regular bowl game</div>
                    <div>1 point per game in the first playoff round</div>
                    <div>2 points per game in the quarterfinals</div>
                    <div>3 points per game in the semifinals</div>
                    <div>4 points for the championship game</div>
                </div>
            </header>

            {days.map(({ day, games }) => (
                <section key={day} className="mb-8">
                    <h2 className="mb-3 border-b border-zinc-300 pb-1 text-lg font-semibold dark:border-zinc-700">{day}</h2>
                    <div className="grid gap-3">
                        {games.map((game) => {
                            const options = getOptions(game, picks);
                            const feeders = game.feeders ?? [];
                            const badge = ROUND_BADGES[game.round];
                            const isLocked = locked.has(game.id);
                            return (
                                <fieldset
                                    key={game.id}
                                    className={`rounded-lg border bg-white p-4 dark:bg-zinc-900 ${
                                        picks[game.id] || isLocked ? "border-zinc-300 dark:border-zinc-700" : "border-amber-400 dark:border-amber-600"
                                    } ${isLocked ? "opacity-70" : ""}`}
                                >
                                    <legend className="sr-only">{game.name}</legend>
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
                                    {isLocked && (
                                        <div className="mb-2 text-xs font-medium text-zinc-500">
                                            🔒 Locked{picks[game.id] ? "" : ": this game has started (no pick)"}
                                        </div>
                                    )}
                                    <div role="radiogroup" aria-label={game.name} className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                        {options.map((team, i) => {
                                            if (team === null) {
                                                const feederId = feeders[i - game.teams.length];
                                                return (
                                                    <div
                                                        key={`tbd-${i}`}
                                                        className="rounded-md border border-dashed border-zinc-300 px-3 py-2 text-sm italic text-zinc-400 dark:border-zinc-700"
                                                    >
                                                        {placeholderLabel(feederId)}
                                                    </div>
                                                );
                                            }
                                            const selected = picks[game.id] === team;
                                            return (
                                                <button
                                                    key={team}
                                                    type="button"
                                                    role="radio"
                                                    aria-checked={selected}
                                                    onClick={() => choose(game, team)}
                                                    disabled={busy || isLocked}
                                                    className={`rounded-md border px-3 py-2 text-left text-sm font-medium transition-colors ${
                                                        selected
                                                            ? "border-blue-600 bg-blue-600 text-white disabled:opacity-100"
                                                            : "border-zinc-300 hover:border-blue-400 hover:bg-blue-50 dark:border-zinc-700 dark:hover:bg-zinc-800"
                                                    }`}
                                                >
                                                    {selected && <span aria-hidden>✓ </span>}
                                                    {label(team)}
                                                </button>
                                            );
                                        })}
                                    </div>
                                </fieldset>
                            );
                        })}
                    </div>
                </section>
            ))}

            <div className="fixed inset-x-0 bottom-0 border-t border-zinc-300 bg-white/95 backdrop-blur dark:border-zinc-700 dark:bg-zinc-950/95">
                <div className="mx-auto flex max-w-3xl items-center justify-between gap-4 px-4 py-3">
                    <div className="text-sm">
                        <div className="font-medium">
                            {pickedCount}/{totalGames} picked
                            {pickedCount === totalGames && " 🎉"}
                        </div>
                        <div className={error ? "text-red-600" : "text-zinc-500"} aria-live="polite">
                            {error ?? (isSaving ? "Saving…" : dirty ? "Unsaved changes" : "No changes")}
                        </div>
                    </div>
                    <div className="flex gap-2">
                        <button
                            type="button"
                            onClick={cancel}
                            disabled={busy}
                            className="rounded-md border border-zinc-300 px-4 py-2 font-semibold hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:hover:bg-zinc-800"
                        >
                            Cancel
                        </button>
                        <button
                            type="button"
                            onClick={save}
                            disabled={busy || !dirty}
                            className="rounded-md bg-blue-600 px-5 py-2 font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                            {isSaving ? "Saving…" : "Save picks"}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}

function sortKeys(picks: Picks) {
    return Object.fromEntries(Object.entries(picks).sort(([a], [b]) => a.localeCompare(b)));
}
