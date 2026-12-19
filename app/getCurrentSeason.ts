import { getSeasonState } from "@/lib/seasonState";
import type { Season } from "@/lib/season";
import getLatestSeason from "./getLatestSeason";

/**
 * The latest season with the organizer's admin-page edits applied. Once the admin page has
 * been saved, its announcement and results replace the ones in seasons.json.
 */
export default async function getCurrentSeason(): Promise<Season> {
    const season = getLatestSeason();
    try {
        const state = await getSeasonState(season.name);
        if (state) return { ...season, announcement: state.announcement, results: state.results };
    } catch (err) {
        // Fall back to seasons.json rather than taking the page down.
        console.error("Failed to load season state", err);
    }
    return season;
}
