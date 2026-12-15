import { getUserDeadline, type Season } from "@/lib/season";

/** Whether picks can still be saved. Without an email, this is the season-wide deadline. */
export default function getAllowPicks(season: Season, email?: string | null) {
    return getUserDeadline(season, email) > Date.now();
}
