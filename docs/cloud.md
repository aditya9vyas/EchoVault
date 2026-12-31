# Google accounts

Signed-out visitors start on the Log in or Sign up screen. Both actions use Google. Existing sessions open their own dashboard directly. First sign-in creates the account. Use the same Google account on another device to see its library. Local examples and previously saved files stay separate unless you choose **Copy local memories to cloud**. Copying skips existing IDs. Extension imports into an account require a separate opt-in on each device.

## Deployment

1. Create a Firebase project, register a web app and enable the Google provider in Authentication. Add the deployed hostname to authorized domains. For this portfolio the hostname is `aditya9vyas.github.io`.
2. Create the default Firestore database. Deploy the checked-in rules with `firebase deploy --only firestore:rules --project YOUR_PROJECT_ID` before enabling sign-in.
3. Set the GitHub Actions repository variable `FIREBASE_WEB_CONFIG` to the Firebase web app configuration as valid JSON. Use the client configuration only. Never supply a service account key. Run the Pages workflow again. For local development set `VITE_FIREBASE_CONFIG` in .env.local.
4. Check login and logout in two browser profiles, then verify another account cannot see the same records.

## Local tests

Run `firebase emulators:start --project demo-echovault --only auth,firestore`, then `VITE_EMULATE=true npm run dev -- --host 127.0.0.1 --port 5177` in another terminal. Run `node rules-smoke.mjs` and `node cloud-smoke.mjs` from the repository root. These tests use emulator identities and synthetic content.

## Storage and privacy

Firestore stores text and metadata under each authenticated UID. Original files are split into blocks of 700,000 bytes and saved atomically with metadata. Cloud limits are 8.4 MB per file and 900 KB for combined text fields. A new browser session downloads the library, including attachments, and regenerates search vectors locally. Firestore quotas apply. Simultaneous edits to the same record use the last committed write.

The app keeps the cloud library in memory. Sign out on shared devices. Cloud access requires connectivity. Local mode supports offline use. The account feature uses access rules, not end-to-end encryption. Pages hosted on the same origin share browser storage, so use a dedicated origin for sensitive deployments.
