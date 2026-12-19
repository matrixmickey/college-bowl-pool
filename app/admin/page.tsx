import { auth0 } from "@/lib/auth0";
import { isAdmin } from "@/lib/admin";
import { getSeasonState } from "@/lib/seasonState";
import { validResults } from "@/lib/standings";
import Link from "next/link";
import { redirect } from "next/navigation";
import getCurrentSeason from "../getCurrentSeason";
import AdminForm from "./AdminForm";

export const dynamic = "force-dynamic";

export default async function Admin() {
    const session = await auth0.getSession();
    if (!isAdmin(session?.user)) {
        redirect("/");
    }

    const season = await getCurrentSeason();
    const state = await getSeasonState(season.name).catch(() => null);

    return (
        <div className="min-h-screen bg-zinc-50 font-sans text-zinc-900 dark:bg-black dark:text-zinc-100">
            <div className="mx-auto max-w-3xl px-4 pb-32 pt-8">
                <Link href="/" className="text-sm text-blue-700 underline dark:text-blue-400">
                    ← Back to home
                </Link>
                <h1 className="mb-6 mt-3 text-3xl font-bold">Admin</h1>
                <AdminForm
                    season={season}
                    initialAnnouncement={season.announcement ?? ""}
                    initialResults={validResults(season)}
                    initialSavedAt={state?.updatedAt ?? null}
                />
            </div>
        </div>
    );
}
