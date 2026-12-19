"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import type { Season } from "@/lib/season";
import { actualTeams, sanitizeResults, type Results } from "@/lib/standings";
import { dateTimeFmt, formatKickoffTime, groupByDay, sortByKickoff, teamLabel } from "@/lib/format";
import { saveAdminState } from "./actions";

type Props = {
    season: Season;
    initialAnnouncement: string;
    initialResults: Results;
    initialSavedAt: number | null;
};

const sameResults = (a: Results, b: Results) =>
    Object.keys(a).length === Object.keys(b).length && Object.entries(a).every(([k, v]) => b[k] === v);

export default function AdminForm({ season, initialAnnouncement, initialResults, initialSavedAt }: Props) {
    const [announcement, setAnnouncement] = useState(initialAnnouncement);
    const [results, setResults] = useState<Results>(initialResults);
    const [saved, setSaved] = useState({ announcement: initialAnnouncement, results: initialResults });
    const [savedAt, setSavedAt] = useState(initialSavedAt);
    const [error, setError] = useState<string | null>(null);
    const [isSaving, startSaving] = useTransition();

    const days = useMemo(() => groupByDay(sortByKickoff(season.games)), [season]);
    const dirty = announcement.trim() !== saved.announcement.trim() || !sameResults(results, saved.results);
    const decided = Object.keys(results).length;

    useEffect(() => {
        if (!dirty) return;
        const warn = (e: BeforeUnloadEvent) => e.preventDefault();
        window.addEventListener("beforeunload", warn);
        return () => window.removeEventListener("beforeunload", warn);
    }, [dirty]);

    function setWinner(gameId: string, team: string | null) {
        setError(null);
        setResults((prev) => {
            const next = { ...prev };
            if (team) next[gameId] = team;
            else delete next[gameId];
            // Clears later playoff results that depended on a changed earlier result.
            return sanitizeResults(season, next);
        });
    }

    function save() {
        startSaving(async () => {
            setError(null);
            const res = await saveAdminState({ announcement, results });
            if (res.ok) {
                setResults(res.results);
                setSaved({ announcement: announcement.trim(), results: res.results });
                setSavedAt(res.savedAt);
            } else {
                setError(res.error);
            }
        });
    }

    return (
        <>
            <section className="mb-10">
                <h2 className="mb-1 text-xl font-semibold">Message for everyone</h2>
                <p className="mb-2 text-sm text-zinc-600 dark:text-zinc-400">
                    Shown at the top of the home page to everyone. Leave blank to hide it. A blank line starts a new paragraph.
                </p>
                <textarea
                    value={announcement}
                    onChange={(e) => setAnnouncement(e.target.value)}
                    rows={4}
                    maxLength={2000}
                    disabled={isSaving}
                    className="w-full rounded-md border border-zinc-300 bg-white p-3 text-sm dark:border-zinc-700 dark:bg-zinc-900"
                    placeholder="e.g. Reminder: payment is due Friday!"
                />
            </section>

            <section>
                <h2 className="mb-1 text-xl font-semibold">Game results</h2>
                <p className="mb-4 text-sm text-zinc-600 dark:text-zinc-400">
                    {decided} of {season.games.length} games final. Pick the winner of each finished game. Playoff games
                    show their teams once the earlier rounds have results.
                </p>
                {days.map(({ day, games }) => (
                    <div key={day} className="mb-6">
                        <h3 className="mb-2 border-b border-zinc-300 pb-1 font-semibold dark:border-zinc-700">{day}</h3>
                        <div className="grid gap-2">
                            {games.map((game) => {
                                const teams = actualTeams(game, results);
                                const winner = results[game.id];
                                return (
                                    <div
                                        key={game.id}
                                        className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-zinc-300 bg-white px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900"
                                    >
                                        <div className="min-w-0">
                                            <div className="text-sm font-medium">{game.name}</div>
                                            <div className="text-xs text-zinc-500">{formatKickoffTime(game)}</div>
                                        </div>
                                        <div role="radiogroup" aria-label={`${game.name} winner`} className="flex flex-wrap gap-1">
                                            {teams.map((team, i) =>
                                                team === null ? (
                                                    <span key={`tbd-${i}`} className="rounded border border-dashed border-zinc-300 px-2 py-1 text-xs italic text-zinc-400 dark:border-zinc-700">
                                                        TBD
                                                    </span>
                                                ) : (
                                                    <button
                                                        key={team}
                                                        type="button"
                                                        role="radio"
                                                        aria-checked={winner === team}
                                                        disabled={isSaving}
                                                        onClick={() => setWinner(game.id, team)}
                                                        className={`rounded border px-2 py-1 text-xs font-medium ${
                                                            winner === team
                                                                ? "border-green-600 bg-green-600 text-white"
                                                                : "border-zinc-300 hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
                                                        }`}
                                                    >
                                                        {winner === team && "✓ "}
                                                        {teamLabel(season, team)}
                                                    </button>
                                                ),
                                            )}
                                            <button
                                                type="button"
                                                disabled={isSaving || !winner}
                                                onClick={() => setWinner(game.id, null)}
                                                className="rounded px-2 py-1 text-xs text-zinc-500 hover:underline disabled:invisible"
                                            >
                                                Clear
                                            </button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                ))}
            </section>

            <div className="fixed inset-x-0 bottom-0 border-t border-zinc-300 bg-white/95 backdrop-blur dark:border-zinc-700 dark:bg-zinc-950/95">
                <div className="mx-auto flex max-w-3xl items-center justify-between gap-4 px-4 py-3">
                    <div className={`text-sm ${error ? "text-red-600" : "text-zinc-500"}`} aria-live="polite">
                        {error ??
                            (isSaving
                                ? "Saving…"
                                : dirty
                                  ? "Unsaved changes"
                                  : savedAt
                                    ? `Saved ${dateTimeFmt.format(savedAt)}`
                                    : "Not saved yet (showing values from seasons.json)")}
                    </div>
                    <button
                        type="button"
                        onClick={save}
                        disabled={isSaving || !dirty}
                        className="rounded-md bg-blue-600 px-5 py-2 font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        {isSaving ? "Saving…" : "Save"}
                    </button>
                </div>
            </div>
        </>
    );
}
