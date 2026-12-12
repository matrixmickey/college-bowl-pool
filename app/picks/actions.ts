"use server";

import { auth0 } from "@/lib/auth0";
import { setPicks } from "@/lib/firestore";
import { sanitizePicks, type Picks } from "@/lib/season";
import getLatestSeason from "../getLatestSeason";
import getAllowPicks from "../getAllowPicks";

export type SaveResult =
    | { ok: true; savedAt: number; count: number }
    | { ok: false; error: string };

export async function savePicks(picks: Picks): Promise<SaveResult> {
    const session = await auth0.getSession();
    if (!session) {
        return { ok: false, error: "Your session has expired. Please log in again." };
    }

    const season = getLatestSeason();
    if (!getAllowPicks(season)) {
        return { ok: false, error: "The pick deadline has passed." };
    }

    if (typeof picks !== "object" || picks === null || Array.isArray(picks)) {
        return { ok: false, error: "Invalid picks." };
    }

    // Never trust the client: keep only picks that are valid for this bracket.
    const clean = sanitizePicks(season, picks);
    const savedAt = Date.now();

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

    return { ok: true, savedAt, count: Object.keys(clean).length };
}
