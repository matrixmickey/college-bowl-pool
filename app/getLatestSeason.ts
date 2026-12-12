import seasons from "@/seasons.json"
import type { Season } from "@/lib/season"

export default function getLatestSeason(): Season {
    return (seasons as Season[]).reduce((latest, season) => {
        return season.submissionDeadline > latest.submissionDeadline ? season : latest;
    });
}
