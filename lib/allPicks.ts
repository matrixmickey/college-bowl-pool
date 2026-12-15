import type { Game, Picks } from "./season";

export type Player = { id: string; name: string; picks: Picks; isMe: boolean };
export type PickGroup = { team: string | null; players: Player[] };

/** Splits players by the team they picked: the game's known teams first, then others by popularity, then "No pick". */
export function groupPicks(game: Game, players: Player[]): PickGroup[] {
    const byTeam = new Map<string, Player[]>(game.teams.map((t) => [t, []]));
    const noPick: Player[] = [];
    for (const p of players) {
        const team = p.picks[game.id];
        if (!team) noPick.push(p);
        else byTeam.set(team, [...(byTeam.get(team) ?? []), p]);
    }
    const known = game.teams.map((team) => ({ team, players: byTeam.get(team)! }));
    const others = [...byTeam.entries()]
        .filter(([team]) => !game.teams.includes(team))
        .map(([team, ps]) => ({ team, players: ps }))
        .sort((a, b) => b.players.length - a.players.length || a.team.localeCompare(b.team));
    return [...known, ...others, ...(noPick.length ? [{ team: null, players: noPick }] : [])];
}
