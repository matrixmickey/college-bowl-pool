import { Firestore } from "@google-cloud/firestore";
import type { Picks } from "./season";

// On Cloud Run this authenticates as the service's service account via
// Application Default Credentials. Locally, use `gcloud auth application-default login`.
const globalForFirestore = globalThis as unknown as { firestore?: Firestore };
export const firestore = globalForFirestore.firestore ?? new Firestore({ ignoreUndefinedProperties: true });
globalForFirestore.firestore = firestore;

export type PicksDoc = {
    season: string;
    userId: string;
    name?: string;
    email?: string;
    picks: Picks;
    updatedAt: number;
};

function picksDocRef(season: string, userId: string) {
    // Auth0 subs look like "google-oauth2|123"; strip "/" which Firestore forbids in IDs.
    return firestore.collection("picks").doc(`${season}__${userId.replace(/\//g, "_")}`);
}

export async function getPicks(season: string, userId: string): Promise<PicksDoc | null> {
    const snap = await picksDocRef(season, userId).get();
    return snap.exists ? (snap.data() as PicksDoc) : null;
}

export async function getAllPicks(season: string): Promise<PicksDoc[]> {
    const snap = await firestore.collection("picks").where("season", "==", season).get();
    return snap.docs.map((d) => d.data() as PicksDoc);
}

/** Name to show other players. Falls back to the email's local part so full addresses aren't exposed. */
export function displayName(doc: Pick<PicksDoc, "name" | "email">): string {
    const name = doc.name?.trim();
    if (name && !name.includes("@")) return name;
    const source = name || doc.email || "";
    return source.split("@")[0] || "Unknown player";
}

export async function setPicks(doc: PicksDoc): Promise<void> {
    await picksDocRef(doc.season, doc.userId).set(doc);
}
