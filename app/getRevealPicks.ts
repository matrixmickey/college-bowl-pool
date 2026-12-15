import getAllowPicks from "./getAllowPicks";

/** Everyone's picks are visible only after the deadline and once the admin flips picksRevealed in seasons.json. */
export default function getRevealPicks(season: { submissionDeadline: number; picksRevealed?: boolean }) {
    return !getAllowPicks(season) && season.picksRevealed === true;
}
