import { OAuth2Client } from "google-auth-library";
import { ROUND_LABELS, type Picks, type Round, type Season } from "./season";

// Sends through the Gmail API with a send-only (gmail.send) OAuth refresh token.
// GMAIL_OAUTH is a JSON blob {client_id, client_secret, refresh_token, user} stored in
// Secret Manager; create or refresh it with `node scripts/gmail-auth.mjs`.
const ADMIN_EMAIL = process.env.PICKS_ADMIN_EMAIL ?? "matrixmickey@gmail.com";
const ROUND_ORDER: Round[] = ["cfp-first-round", "cfp-quarterfinal", "cfp-semifinal", "cfp-championship", "bowl"];
const SEND_URL = "https://gmail.googleapis.com/gmail/v1/users/me/messages/send";

let gmail: { client: OAuth2Client; user?: string } | null | undefined;
function getGmail() {
    if (gmail !== undefined) return gmail;
    const raw = process.env.GMAIL_OAUTH;
    if (!raw) return (gmail = null);
    try {
        const c = JSON.parse(raw);
        const client = new OAuth2Client({ clientId: c.client_id, clientSecret: c.client_secret });
        client.setCredentials({ refresh_token: c.refresh_token });
        gmail = { client, user: c.user };
    } catch (err) {
        console.error("GMAIL_OAUTH is not valid JSON", err);
        gmail = null;
    }
    return gmail;
}

/** Strips CR/LF so values can't inject extra headers. */
const headerSafe = (s: string) => s.replace(/[\r\n]+/g, " ").trim();
const encodeWord = (s: string) => `=?UTF-8?B?${Buffer.from(s, "utf8").toString("base64")}?=`;
const b64Body = (s: string) => Buffer.from(s, "utf8").toString("base64").replace(/.{76}/g, "$&\r\n");

function buildMime(m: { from?: string; to: string; bcc?: string; subject: string; text: string; html: string }) {
    const boundary = `bowlpool_${crypto.randomUUID()}`;
    const headers = [
        m.from && `From: ${encodeWord("College Bowl Pool")} <${headerSafe(m.from)}>`,
        `To: ${headerSafe(m.to)}`,
        m.bcc && `Bcc: ${headerSafe(m.bcc)}`,
        `Subject: ${encodeWord(m.subject)}`,
        "MIME-Version: 1.0",
        `Content-Type: multipart/alternative; boundary="${boundary}"`,
    ].filter(Boolean);
    const part = (type: string, body: string) =>
        [`--${boundary}`, `Content-Type: ${type}; charset=UTF-8`, "Content-Transfer-Encoding: base64", "", b64Body(body)].join("\r\n");
    return [...headers, "", part("text/plain", m.text), part("text/html", m.html), `--${boundary}--`, ""].join("\r\n");
}

const esc = (s: string) =>
    s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York", weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short",
});

function buildEmail(season: Season, picks: Picks, userName: string, savedAt: number, deadline: number) {
    const total = season.games.length;
    const count = Object.keys(picks).length;
    const seeds = season.cfpSeeds ?? {};
    const label = (team: string) => (seeds[team] ? `(${seeds[team]}) ${team}` : team);

    const sections = ROUND_ORDER.map((round) => ({
        round,
        games: season.games.filter((g) => g.round === round).sort((a, b) => a.time - b.time),
    })).filter((s) => s.games.length);

    const text = [
        `${userName}'s ${season.name} bowl pool picks (${count}/${total} picked)`,
        `Saved ${fmt.format(savedAt)}. Picks lock ${fmt.format(deadline)}.`,
        "",
        ...sections.flatMap(({ round, games }) => [
            `== ${ROUND_LABELS[round]} ==`,
            ...games.map((g) => `${g.name}: ${picks[g.id] ? label(picks[g.id]) : "(no pick)"}`),
            "",
        ]),
    ].join("\n");

    const html = `
<div style="font-family:Arial,Helvetica,sans-serif;color:#18181b;max-width:640px">
  <h2 style="margin:0 0 4px">${esc(userName)}'s ${esc(season.name)} bowl pool picks</h2>
  <p style="margin:0 0 16px;color:#52525b;font-size:14px">
    ${count}/${total} picked · Saved ${esc(fmt.format(savedAt))}<br>
    Picks lock ${esc(fmt.format(deadline))}. You can change them until then.
  </p>
  ${sections.map(({ round, games }) => `
  <h3 style="margin:20px 0 6px;font-size:16px">${esc(ROUND_LABELS[round])}</h3>
  <table cellpadding="6" cellspacing="0" style="border-collapse:collapse;width:100%;font-size:14px">
    ${games.map((g) => {
        const pick = picks[g.id];
        return `<tr style="border-bottom:1px solid #e4e4e7">
      <td>${esc(g.name)}<br><span style="color:#71717a;font-size:12px">${esc(g.teams.length === 2 ? g.teams.map(label).join(" vs. ") : g.location)}</span></td>
      <td style="text-align:right;font-weight:bold;${pick ? "" : "color:#d97706"}">${pick ? esc(label(pick)) : "No pick"}</td>
    </tr>`;
    }).join("")}
  </table>`).join("")}
</div>`;

    return { subject: `${userName}'s ${season.name} bowl pool picks (${count}/${total})`, text, html };
}

/** Emails the user's picks to them, BCCing the pool admin. Returns whether it was sent. */
export async function sendPicksEmail(opts: {
    season: Season;
    picks: Picks;
    userName: string;
    userEmail?: string;
    savedAt: number;
    deadline: number;
}): Promise<boolean> {
    const g = getGmail();
    if (!g) {
        console.error("Picks email not sent: GMAIL_OAUTH not configured");
        return false;
    }
    const { subject, text, html } = buildEmail(opts.season, opts.picks, opts.userName, opts.savedAt, opts.deadline);
    const validEmail = opts.userEmail && /^[^\s@<>,;:"]+@[^\s@<>,;:"]+$/.test(opts.userEmail);
    const to = validEmail ? opts.userEmail! : ADMIN_EMAIL;
    const mime = buildMime({
        from: g.user,
        to,
        bcc: to.toLowerCase() !== ADMIN_EMAIL.toLowerCase() ? ADMIN_EMAIL : undefined,
        subject,
        text,
        html,
    });
    try {
        await g.client.request({
            url: SEND_URL,
            method: "POST",
            data: { raw: Buffer.from(mime, "utf8").toString("base64url") },
        });
        return true;
    } catch (err) {
        console.error("Failed to send picks email", err);
        return false;
    }
}
