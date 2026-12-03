# Optional AWS sync vault

This is an **opt-in, single-owner** sync path. It stores one shared exam plan and each device's daily aggregate counts in DynamoDB. The detailed web task history, Chrome browsing state, Android screen contents, and full URLs stay local. Devices continue working when AWS is unavailable. Each client uploads only after its **Sync now** button is pressed.

## Cost and lifecycle

As of 2026-12-03, AWS offers a new-account **Free Plan** with a hard no-charge boundary, but it ends after six months or when its credits run out. The account is then suspended unless upgraded; AWS says data is retained for 90 days after suspension. DynamoDB's 25 provisioned read/write capacity units and 25 GB Standard storage, and Lambda's 1 million monthly requests/400,000 GB-seconds are ongoing allowances. This stack uses one DynamoDB Standard table provisioned at 25/25, one 128 MB Lambda function limited to two concurrent requests, and no API Gateway. Free allowances are account-wide and can change. Do not upgrade to a paid account unless you accept possible charges. Existing paid AWS accounts can incur charges; check account plan and current pricing before deployment.

The Lambda function URL is publicly invocable at the AWS edge, but every data operation requires a random 256-bit vault key. The server stores only its SHA-256 hash and never logs requests. Anyone with the raw key can read, change, or delete this vault, so treat it as a password. Public traffic can still consume the Free Plan credits; the Free Plan prevents billing but may suspend the project early. This is an experimental personal sync service, not a multi-tenant production authentication system.

## Set up on a new AWS Free Plan account

1. Create a new AWS account using the **Free Plan**, not Paid. Keep it on the Free Plan. Use one region (for example, `ap-south-1`). Enable AWS's cost/credit alerts in the console.
2. Install the AWS CLI 2.32+ and AWS SAM CLI locally. Run `aws login --profile focusramp --remote` and complete the AWS browser sign-in yourself. Choose `ap-south-1` when asked for a region. This uses temporary credentials; do not create or paste long-lived access keys. If you use IAM Identity Center, configure its SSO profile instead.
3. Run `node cloud/create-vault-key.mjs` in a private terminal. Save the raw **Vault key** in a password manager. Copy only **VaultKeyHash** into the stack parameter.
4. From the repository root, run `sam build --template-file cloud/template.yaml` and `sam deploy --guided --capabilities CAPABILITY_IAM`. Name the stack `focusramp-sync`, choose the same region, enter the hash and the exact public Vercel origin (for example, `https://focusramp.vercel.app`, with no trailing slash). SAM packages the function and may create a managed deployment bucket.
5. Read the stack's `SyncUrl` output. In FocusRamp's dashboard Settings, enter that URL and the raw vault key, then press **Sync now**. In the extension's plan page, enter the same pair and grant Chrome access to that exact URL. On Android, use the Cloud sync card in a **new, physically tested build**. The currently published 0.5.1 APK does not contain Android sync.

The web app accepts only HTTPS AWS Lambda function URLs. The backend accepts only the configured Vercel origin or Chrome extension origins for browser requests. A non-browser Android request has no Origin header. You can set `ExtensionOrigin` to one exact `chrome-extension://<id>` in the stack to restrict browser CORS further. The key is still required on every request.

## Sync rules

- The first device with a plan creates the shared plan. A later web device sees a plan difference and must explicitly choose **Use cloud plan here** or **Replace cloud plan**. The extension and Android have a separate **Use cloud exam plan/guide** button. Site/app selections and accessibility settings stay local.
- Each installation has a random device ID. Its daily totals replace only that installation's previous snapshot after a revision check. A conflict asks the user to pull and try again; it does not silently overwrite a newer revision.
- Web uploads completed timer minutes, completed/early-ended counts for up to 90 days. It never uploads task names or demo choices. Chrome uploads pause/choice/scroll-burst aggregates for up to 90 active days. Android source prepares recent guided-time, detected scroll, pause and optional Android-reported foreground-time totals; its updated APK is withheld pending physical-device testing. These are different measurements and are displayed separately.
- **Disconnect** removes the key from that installation. **Delete all cloud data** deletes records in this vault but does not erase local device history. Changing the raw key requires deploying a new hash and reconnecting devices; there is no account recovery.
- If AWS Free Plan expires, local records remain. Export local data before changing phones or browsers. AWS is not the only copy of device history.

## Verification

`node --test cloud/tests/*.test.mjs` validates authentication, origins, schema, revisions, privacy exclusions, and deletion. `cloud/tests/browser-smoke.cjs` runs an in-memory API through a Chromium route to check the dashboard's explicit upload and remote deletion. No live AWS deployment has been run yet. Before relying on sync, deploy the stack, test the real URL on all three platforms, inspect AWS usage, and confirm local fallback with the network off.
