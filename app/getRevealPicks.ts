import type { Season } from "@/lib/season";
import getAllowPicks from "./getAllowPicks";

/**
 * Everyone's picks are visible only after the season-wide deadline, once the admin flips
 * picksRevealed in seasons.json, and once every late entrant's deadline has passed too.
 */
export default function getRevealPicks(season: Season) {
    const lateStillOpen = (season.lateEntries ?? []).some((l) => l.deadline > Date.now());
    return !getAllowPicks(season) && season.picksRevealed === true && !lateStillOpen;
}
