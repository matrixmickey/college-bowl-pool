"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import {
    getOptions,
    ROUND_LABELS,
    sanitizePicks,
    type Game,
    type Picks,
    type Round,
    type Season,
} from "@/lib/season";
import { savePicks } from "./actions";

const CFP_ROUNDS: Round[] = ["cfp-first-round", "cfp-quarterfinal", "cfp-semifinal", "cfp-championship"];

// Fixed time zone so server and client render identical text.
const TZ = "America/New_York";
const dateFmt = new Intl.DateTimeFormat("en-US", { timeZone: TZ, weekday: "short", month: "short", day: "numeric" });
const dateTimeFmt = new Intl.DateTimeFormat("en-US", {
    timeZone: TZ, weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short",
});
const timeOnlyFmt = new Intl.DateTimeFormat("en-US", { timeZone: TZ, hour: "numeric", minute: "2-digit" });

function formatKickoff(game: Game) {
    return game.timeTbd ? `${dateFmt.format(game.time)} · Time TBA` : dateTimeFmt.format(game.time);
}

type Props = {
    season: Season;
    initialPicks: Picks;
    initialSavedAt: number | null;
    userName: string | null;
};

export default function PicksForm({ season, initialPicks, initialSavedAt, userName }: Props) {
    const [picks, setPicksState] = useState<Picks>(initialPicks);
    const [savedPicks, setSavedPicks] = useState<Picks>(initialPicks);
    const [savedAt, setSavedAt] = useState<number | null>(initialSavedAt);
    const [error, setError] = useState<string | null>(null);
    const [emailNote, setEmailNote] = useState<string | null>(null);
    const [isSaving, startSaving] = useTransition();

    const gamesById = useMemo(() => new Map(season.games.map((g) => [g.id, g])), [season]);
    const seeds = season.cfpSeeds ?? {};
    const totalGames = season.games.length;
    const pickedCount = Object.keys(picks).length;
    const dirty = JSON.stringify(sortKeys(picks)) !== JSON.stringify(sortKeys(savedPicks));

    useEffect(() => {
        if (!dirty) return;
        const warn = (e: BeforeUnloadEvent) => e.preventDefault();
        window.addEventListener("beforeunload", warn);
        return () => window.removeEventListener("beforeunload", warn);
    }, [dirty]);

    const sections = useMemo(() => {
        const byTime = (a: Game, b: Game) => a.time - b.time;
        return [
            ...CFP_ROUNDS.map((round) => ({
                round,
                games: season.games.filter((g) => g.round === round).sort(byTime),
            })),
            { round: "bowl" as Round, games: season.games.filter((g) => g.round === "bowl").sort(byTime) },
        ].filter((s) => s.games.length > 0);
    }, [season]);

    function choose(game: Game, team: string) {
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
            setEmailNote(null);
            const toSave = picks;
            const result = await savePicks(toSave);
            if (result.ok) {
                setSavedPicks(toSave);
                setSavedAt(result.savedAt);
                setEmailNote(result.emailSent ? "confirmation emailed" : "but the confirmation email couldn't be sent");
            } else {
                setError(result.error);
            }
        });
    }

    const teamLabel = (team: string) => (seeds[team] ? `(${seeds[team]}) ${team}` : team);

    function placeholderLabel(feederId: string) {
        const feeder = gamesById.get(feederId);
        if (!feeder) return "TBD";
        if (feeder.round === "cfp-first-round") {
            return `Pick ${feeder.teams.map(teamLabel).join(" / ")} winner`;
        }
        return `Pick ${feeder.name} winner`;
    }

    return (
        <div className="mx-auto max-w-3xl px-4 pb-32 pt-8">
            <header className="mb-8">
                <h1 className="text-3xl font-bold">{season.name} Bowl Pool</h1>
                <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
                    {userName && <>Picking as <span className="font-medium">{userName}</span> · </>}
                    Picks lock {dateTimeFmt.format(season.submissionDeadline)}
                </p>
                <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
                    Pick a winner for every game. Playoff picks carry forward: your later-round options are the teams you
                    picked to advance.
                </p>
            </header>

            {sections.map(({ round, games }) => {
                const done = games.filter((g) => picks[g.id]).length;
                return (
                    <section key={round} className="mb-10">
                        <div className="mb-3 flex items-baseline justify-between border-b border-zinc-300 pb-1 dark:border-zinc-700">
                            <h2 className="text-xl font-semibold">{ROUND_LABELS[round]}</h2>
                            <span className="text-sm text-zinc-500">
                                {done}/{games.length} · {games[0].points} pt{games[0].points === 1 ? "" : "s"} each
                            </span>
                        </div>
                        <div className="grid gap-3">
                            {games.map((game) => {
                                const options = getOptions(game, picks);
                                const feeders = game.feeders ?? [];
                                return (
                                    <fieldset
                                        key={game.id}
                                        className={`rounded-lg border bg-white p-4 dark:bg-zinc-900 ${
                                            picks[game.id] ? "border-zinc-300 dark:border-zinc-700" : "border-amber-400 dark:border-amber-600"
                                        }`}
                                    >
                                        <legend className="sr-only">{game.name}</legend>
                                        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4">
                                            <div className="font-semibold">{game.name}</div>
                                            <div className="text-xs text-zinc-500">{formatKickoff(game)}</div>
                                        </div>
                                        <div className="mb-3 -mt-2 text-xs text-zinc-500">{game.location}</div>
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
                                                        disabled={isSaving}
                                                        className={`rounded-md border px-3 py-2 text-left text-sm font-medium transition-colors ${
                                                            selected
                                                                ? "border-blue-600 bg-blue-600 text-white"
                                                                : "border-zinc-300 hover:border-blue-400 hover:bg-blue-50 dark:border-zinc-700 dark:hover:bg-zinc-800"
                                                        }`}
                                                    >
                                                        {selected && <span aria-hidden>✓ </span>}
                                                        {teamLabel(team)}
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </fieldset>
                                );
                            })}
                        </div>
                    </section>
                );
            })}

            <div className="fixed inset-x-0 bottom-0 border-t border-zinc-300 bg-white/95 backdrop-blur dark:border-zinc-700 dark:bg-zinc-950/95">
                <div className="mx-auto flex max-w-3xl items-center justify-between gap-4 px-4 py-3">
                    <div className="text-sm">
                        <div className="font-medium">
                            {pickedCount}/{totalGames} picked
                            {pickedCount === totalGames && " 🎉"}
                        </div>
                        <div className={error ? "text-red-600" : "text-zinc-500"} aria-live="polite">
                            {error
                                ? error
                                : isSaving
                                  ? "Saving…"
                                  : dirty
                                    ? "Unsaved changes"
                                    : savedAt
                                      ? `Saved ${timeOnlyFmt.format(savedAt)} ET${emailNote ? `, ${emailNote}` : ""}`
                                      : "Not saved yet"}
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={save}
                        disabled={isSaving || !dirty}
                        className="rounded-md bg-blue-600 px-5 py-2 font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        {isSaving ? "Saving…" : "Save picks"}
                    </button>
                </div>
            </div>
        </div>
    );
}

function sortKeys(picks: Picks) {
    return Object.fromEntries(Object.entries(picks).sort(([a], [b]) => a.localeCompare(b)));
}
