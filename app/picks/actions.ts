"use server";

import { auth0 } from "@/lib/auth0";
import { getPicks, setPicks } from "@/lib/firestore";
import { sendPicksEmail } from "@/lib/email";
import { applyLocks, getLateEntry, getUserDeadline, sanitizePicks, type Picks } from "@/lib/season";
import getLatestSeason from "../getLatestSeason";
import getAllowPicks from "../getAllowPicks";

export type SaveResult =
    | { ok: true; savedAt: number; count: number; emailSent: boolean }
    | { ok: false; error: string };

export async function savePicks(picks: Picks): Promise<SaveResult> {
    const session = await auth0.getSession();
    if (!session) {
        return { ok: false, error: "Your session has expired. Please log in again." };
    }

    const season = getLatestSeason();
    if (!getAllowPicks(season, session.user.email)) {
        return { ok: false, error: "The pick deadline has passed." };
    }

    if (typeof picks !== "object" || picks === null || Array.isArray(picks)) {
        return { ok: false, error: "Invalid picks." };
    }

    let saved: Picks = {};
    try {
        saved = (await getPicks(season.name, session.user.sub))?.picks ?? {};
    } catch (err) {
        console.error("Failed to load existing picks", err);
        return { ok: false, error: "Couldn't save your picks. Please try again." };
    }

    // Never trust the client: keep only picks that are valid for this bracket, and
    // never let a submission change a game that has already kicked off.
    const savedAt = Date.now();
    const preset = getLateEntry(season, session.user.email)?.presetPicks ?? {};
    const clean = applyLocks(season, sanitizePicks(season, picks), saved, preset, savedAt);

    try {
        await setPicks({
            season: season.name,
            userId: session.user.sub,
            name: session.user.name,
            email: session.user.email,
            picks: clean,
            updatedAt: savedAt,
        });
    } catch (err) {
        console.error("Failed to save picks", err);
        return { ok: false, error: "Couldn't save your picks. Please try again." };
    }

    // Awaited (not fire-and-forget): Cloud Run may throttle CPU once the response is sent.
    const emailSent = await sendPicksEmail({
        season,
        picks: clean,
        userName: session.user.name ?? session.user.email ?? "A player",
        userEmail: session.user.email,
        savedAt,
        deadline: getUserDeadline(season, session.user.email),
    });

    return { ok: true, savedAt, count: Object.keys(clean).length, emailSent };
}
