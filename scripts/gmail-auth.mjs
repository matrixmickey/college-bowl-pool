// One-time setup: authorize the app to send mail as your Gmail account (gmail.send scope only)
// and store the credentials in Secret Manager as GMAIL_OAUTH.
//
// Usage: node scripts/gmail-auth.mjs path/to/client_secret.json
//   (the JSON downloaded for a "Desktop app" OAuth client in Google Cloud Console)
//
// The refresh token is written straight to Secret Manager and never printed.
import { OAuth2Client } from "google-auth-library";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import http from "node:http";

const SECRET = "GMAIL_OAUTH";
const SCOPES = ["https://www.googleapis.com/auth/gmail.send", "openid", "email"];

const file = process.argv[2];
if (!file) {
    console.error("Usage: node scripts/gmail-auth.mjs path/to/client_secret.json");
    process.exit(1);
}
const json = JSON.parse(readFileSync(file, "utf8"));
const { client_id, client_secret } = json.installed ?? json.web ?? {};
if (!client_id || !client_secret) {
    console.error("Couldn't find client_id/client_secret in that file. Use a Desktop app OAuth client.");
    process.exit(1);
}

const server = http.createServer();
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const redirectUri = `http://127.0.0.1:${server.address().port}`;
const client = new OAuth2Client({ clientId: client_id, clientSecret: client_secret, redirectUri });

const authUrl = client.generateAuthUrl({ access_type: "offline", prompt: "consent", scope: SCOPES });
console.log(`\nOpen this URL to authorize (opening your browser now):\n\n${authUrl}\n`);
if (process.platform === "win32") spawnSync("rundll32", ["url.dll,FileProtocolHandler", authUrl]);
else spawnSync(process.platform === "darwin" ? "open" : "xdg-open", [authUrl]);

const code = await new Promise((resolve, reject) => {
    server.on("request", (req, res) => {
        const url = new URL(req.url, redirectUri);
        const code = url.searchParams.get("code");
        const error = url.searchParams.get("error");
        if (!code && !error) { res.writeHead(404).end(); return; }
        res.writeHead(200, { "Content-Type": "text/html" });
        res.end(code ? "<h2>Authorized. You can close this tab.</h2>" : `<h2>Authorization failed: ${error}</h2>`);
        server.close();
        if (code) resolve(code);
        else reject(new Error(error));
    });
});

const { tokens } = await client.getToken(code);
if (!tokens.refresh_token) {
    console.error("No refresh token returned. Remove the app at https://myaccount.google.com/permissions and retry.");
    process.exit(1);
}
if (!tokens.scope?.split(" ").includes(SCOPES[0])) {
    console.error("The 'Send email on your behalf' permission wasn't granted. Run again and tick its checkbox on the consent screen.");
    process.exit(1);
}
const ticket = await client.verifyIdToken({ idToken: tokens.id_token, audience: client_id });
const user = ticket.getPayload()?.email;

const payload = JSON.stringify({ client_id, client_secret, refresh_token: tokens.refresh_token, user });
const gcloud = (args, input) => spawnSync("gcloud", args, { input, shell: true, encoding: "utf8" });
const exists = gcloud(["secrets", "describe", SECRET, "--format=value(name)"]).status === 0;
const result = exists
    ? gcloud(["secrets", "versions", "add", SECRET, "--data-file=-"], payload)
    : gcloud(["secrets", "create", SECRET, "--replication-policy=automatic", "--data-file=-"], payload);
if (result.status !== 0) {
    console.error(`Failed to write secret ${SECRET}:\n${result.stderr}`);
    process.exit(1);
}
console.log(`Authorized as ${user}. Stored credentials in Secret Manager secret ${SECRET} (${exists ? "new version" : "created"}).`);
