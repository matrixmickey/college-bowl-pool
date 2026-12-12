import { auth0 } from "@/lib/auth0";
import Link from "next/link";
import getLatestSeason from "./getLatestSeason";
import getAllowPicks from "./getAllowPicks";

export default async function Home() {
  const session = await auth0.getSession();

  const allowPicks = getAllowPicks(getLatestSeason());

  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-50 font-sans dark:bg-black">
      <div>
        <div>Money:</div>
        <div>Buy in is $10.</div>
        <div>Payment is due by 5:30 PM EST on Tuesday Dec 15th.</div>
        <div>Venmo: @matrixmickey</div>
        <div>Zelle: matrixmickey@gmail.com</div>
      </div>
      <div>
        <div>Points:</div>
        <div>1 point per regular bowl game</div>
        <div>1 point per game in the first playoff round</div>
        <div>2 points per game in the quarterfinals</div>
        <div>3 points per game in the semifinals</div>
        <div>4 points for the championship game</div>
      </div>
      <div>Winner takes all. In case of a tie, the winnings will be split evenly.</div>
      {allowPicks && 
      (session
        ? <>
            <div><Link href="/picks" className="text-2xl underline">Click here to make or edit your picks</Link> until 5:30 PM EST on Tuesday Dec 15th. You can edit your picks as many times as you wish until then. Each time you save your picks, you will receive a confirmation email.</div>
          </>
        : <div>Your picks are due by 5:30 PM EST on Tuesday Dec 15th. Login in the top right corner to make your picks.</div>
      )}
    </div>
  );
}
