import { auth0 } from "@/lib/auth0";
import { getPicks } from "@/lib/firestore";
import { sanitizePicks } from "@/lib/season";
import { redirect } from "next/navigation";
import getLatestSeason from "../getLatestSeason";
import getAllowPicks from "../getAllowPicks";
import PicksForm from "./PicksForm";

export const dynamic = "force-dynamic";

export default async function Picks() {
    const session = await auth0.getSession();
    if (!session) {
        redirect("/");
    }
    const latestSeason = getLatestSeason();
    if (!getAllowPicks(latestSeason)) {
        redirect("/");
    }

    const existing = await getPicks(latestSeason.name, session.user.sub);

    return (
        <div className="min-h-screen bg-zinc-50 font-sans text-zinc-900 dark:bg-black dark:text-zinc-100">
            <PicksForm
                season={latestSeason}
                initialPicks={existing ? sanitizePicks(latestSeason, existing.picks) : {}}
                initialSavedAt={existing?.updatedAt ?? null}
                userName={session.user.name ?? session.user.email ?? null}
            />
        </div>
    );
}
