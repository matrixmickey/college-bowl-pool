import { firestore } from "./firestore";
import type { Results } from "./standings";

/** Season settings the organizer edits on the admin page (stored in Firestore, not seasons.json). */
export type SeasonState = {
    announcement: string;
    results: Results;
    updatedAt: number;
    updatedBy?: string;
};

const ref = (season: string) => firestore.collection("seasonState").doc(season);

export async function getSeasonState(season: string): Promise<SeasonState | null> {
    const snap = await ref(season).get();
    return snap.exists ? (snap.data() as SeasonState) : null;
}

export async function setSeasonState(season: string, state: SeasonState): Promise<void> {
    await ref(season).set(state);
}
