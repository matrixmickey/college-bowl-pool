import { displayName, getAllPicks } from "@/lib/firestore";
import { sanitizePicks, type Season } from "@/lib/season";
import type { Player } from "@/lib/allPicks";

/**
 * Everyone in the pool with their (sanitized) picks. Late entrants who haven't saved yet
 * are included with the picks entered on their behalf.
 */
export default async function loadPlayers(season: Season, viewerId?: string): Promise<Player[]> {
    const docs = await getAllPicks(season.name);
    const players: Player[] = docs.map((d) => {
        const preset = season.lateEntries?.find((l) => l.email.toLowerCase() === d.email?.toLowerCase())?.presetPicks ?? {};
        return {
            id: d.userId,
            name: displayName(d),
            picks: sanitizePicks(season, { ...d.picks, ...preset }),
            isMe: d.userId === viewerId,
        };
    });
    const savedEmails = new Set(docs.map((d) => d.email?.toLowerCase()).filter(Boolean));
    for (const late of season.lateEntries ?? []) {
        if (!late.presetPicks || savedEmails.has(late.email.toLowerCase())) continue;
        players.push({
            id: `late:${late.email}`,
            name: displayName({ email: late.email }),
            picks: sanitizePicks(season, late.presetPicks),
            isMe: false,
        });
    }
    return players.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));
}
