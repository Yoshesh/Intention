/**
 * Intention API server: accounts, profiles, daily matching, chat, safety, push, and the AI checks.
 *
 *   npm install && npm run build
 *   ant auth login            # or set ANTHROPIC_API_KEY
 *   npm start                 # http://localhost:8787
 *
 * Settings (environment variables):
 *   DATABASE_PATH       SQLite file (default ./intention.db)
 *   GOOGLE_CLIENT_IDS   comma-separated iOS and Web OAuth client IDs whose Google sign-ins to accept
 *   APPLE_AUDIENCES     bundle ID(s) for Sign in with Apple (default app.intention.dating)
 *   ALLOWED_ORIGINS     web origins allowed to call the API from a browser
 *   EXPO_ACCESS_TOKEN   only if Expo's enhanced push security is on
 *   GOOGLE_VISION_API_KEY  optional reverse image search for photos
 *
 * Routes (all JSON; "🔒" = needs `Authorization: Bearer <token>` from sign-in):
 *   POST /auth/signup  {email|phone, password}         → {token, account, profile}
 *   POST /auth/login   {email|phone, password}         → {token, account, profile}
 *   POST /auth/google  {idToken | accessToken}         → {token, account, profile, givenName?}
 *   POST /auth/apple   {identityToken}                 → {token, account, profile}
 *   POST /auth/logout 🔒 {pushToken?}               ends the session; stops that phone's notifications
 *   GET  /me 🔒                                        → {account, profile}
 *   PUT  /me/profile 🔒 {profile}                       → {profile}   (photos must have passed /photos/analyze)
 *   DELETE /me 🔒                                      deletes the account and everything in it
 *   POST /me/push-token 🔒 {token}
 *   POST /me/face-consent 🔒                          agree to the photo and selfie checks (needed before them)
 *   GET  /match/today 🔒                               → {match, resting, waiting?, movedOn?}
 *   POST /match/moved-on/seen 🔒 {matchId}             they've been shown that this match moved on
 *   POST /match/unmatch 🔒                             → same as /match/today
 *   GET  /match/past 🔒                                → {people}
 *   GET  /messages?after=<id> 🔒                       → {matchId, messages}
 *   POST /messages 🔒 {text}                           → {messages}
 *   POST /reports 🔒 {userId, reason, details?}        reports and blocks
 *   POST /blocks 🔒 {userId}
 *   POST /photos/analyze 🔒 {image, mediaType, others?, main?} → {accepted, reason?}
 *   POST /verify/selfie 🔒 {selfie, challenge, photos} → {status, reason?}
 *   POST /profile/tips 🔒 {profile, photos?}           → {summary, strengths, tips}
 *   POST /match/pick 🔒 {me, candidates}               → {id, why}
 *
 * Every request may send `X-Timezone-Offset` (minutes east of UTC) so "today" is the member's own.
 */
import http from 'node:http';

import { createApp } from './app.js';
import { openDb } from './db.js';
import { startJobs } from './jobs.js';

const PORT = Number(process.env.PORT ?? 8787);
const db = openDb();
http.createServer(createApp(db)).listen(PORT, () => console.log(`Intention server on http://localhost:${PORT}`));
startJobs(db);
