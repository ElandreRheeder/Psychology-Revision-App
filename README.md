# Psychology Quest

An offline and school-hosted revision game for Pearson Edexcel International A Level Psychology.

## Play offline

Open `dist/index.html` directly in a browser. Guest progress stays on that device.

## Run the school edition

Use Node.js 24 or later. The school edition uses the same interface and adds class accounts backed by a SQLite database. It requires the Node server to be running.

```sh
node build.mjs
node manage.mjs create-class "A2 Psychology"
node server.mjs
```

Open [localhost:3000](http://localhost:3000) to test on the same computer. Give students the printed class invite code privately. They select **Sign in → Join a class**, choose two words for their alias, customise their avatar and pick a passphrase. They can opt into the class leaderboard when they join or later in **Your profile**.

For a school deployment, set `QUEST_ORIGIN` to the exact HTTPS origin students will visit and `QUEST_DB` to a persistent database path outside the repository. Run `node server.mjs` on the school host behind its HTTPS reverse proxy. The server listens on `127.0.0.1:3000` by default. Forward the whole origin, including `/api/`, to that listener. Set `PORT` if the listener needs a different port. Run management commands with the same `QUEST_DB` value. A static host can serve the offline edition alone.

## Manage a class

- Run `node manage.mjs rotate-invite <class-id>` to replace a class invite. Existing students keep access.
- Run `node manage.mjs recover <student-alias>` to issue a 30-minute, one-time recovery code. The student chooses **Reset passphrase** on the sign-in screen. Redeeming the code signs out the account’s old sessions.

Accounts use aliases and passphrases. The app has no fields for student names or email addresses. Quiz results, XP, streaks, bookmarks and exam-practice completion sync to the account. Written exam drafts stay in the browser that created them. Sign out after using a shared device. The leaderboard is class-only and opt-in. Each question earns 10 leaderboard points the first time the student answers it correctly. Game XP and exam self-checks contribute to personal progress.

## Verify

```sh
node build.mjs
node --test
```
