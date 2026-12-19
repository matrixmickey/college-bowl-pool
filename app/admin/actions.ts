"use server";

import { auth0 } from "@/lib/auth0";
import { isAdmin } from "@/lib/admin";
import { setSeasonState } from "@/lib/seasonState";
import { sanitizeResults, type Results } from "@/lib/standings";
import getLatestSeason from "../getLatestSeason";

export type AdminSaveResult = { ok: true; savedAt: number; results: Results } | { ok: false; error: string };

const MAX_ANNOUNCEMENT = 2000;

export async function saveAdminState(input: { announcement: string; results: Results }): Promise<AdminSaveResult> {
    const session = await auth0.getSession();
    // Checked on every save, not just when the page loads.
    if (!isAdmin(session?.user)) {
        return { ok: false, error: "Only the pool organizer can do this." };
    }

    const announcement = typeof input?.announcement === "string" ? input.announcement.trim() : "";
    if (announcement.length > MAX_ANNOUNCEMENT) {
        return { ok: false, error: `The message is too long (max ${MAX_ANNOUNCEMENT} characters).` };
    }
    const raw = input?.results && typeof input.results === "object" && !Array.isArray(input.results) ? input.results : {};
    const season = getLatestSeason();
    const results = sanitizeResults(
        season,
        Object.fromEntries(Object.entries(raw).filter(([, v]) => typeof v === "string")) as Results,
    );
    const savedAt = Date.now();

    try {
        await setSeasonState(season.name, { announcement, results, updatedAt: savedAt, updatedBy: session!.user.email });
    } catch (err) {
        console.error("Failed to save admin state", err);
        return { ok: false, error: "Couldn't save. Please try again." };
    }
    return { ok: true, savedAt, results };
}
