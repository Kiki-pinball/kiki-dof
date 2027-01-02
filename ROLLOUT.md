# Kiki DOF proof of concept

## Local review

Use Node 24 with the existing dependencies. Run `npm test --prefix dof-studio`, then `node dof-studio/account-test.mjs --ic` with the sibling kiki-ic checkout present. This exercises the hosted page with intercepted requests, simulated IC players and SQLite in memory. It never contacts Google or an IC server. The live account flow still needs a browser check.

Run `node dof-studio/build.mjs --mock-ic --ic-site` for these separate outputs.

| Output | Purpose |
| --- | --- |
| `dist/index.html` | Standalone offline editor |
| `dist/ic-preview.html` | Interactive account preview with a local player switcher |
| `dist/mock-ic.html` | Local simulation starting directly in the selected player's project |
| `dist/ic-site/` | Hosted candidate containing only `index.html`, `_headers` and `dof-games.json` |
| `dist/wrangler.ic.json` | Deployment configuration targeting only the hosted candidate |

Never publish the simulation files, the entire dist directory or the local navigation snapshots. The default `--site` build and root Wrangler configuration still target the separate offline-only site build.

## Automatic database updates

The [sync workflow](.github/workflows/dof-sync.yml) publishes the hosted build after a tested database update reaches main. Scheduled checks with no changes skip publication. Manual runs can also test and publish the current revision by setting `publish` to true. A regular push alone does not deploy.

Restrict the GitHub environment `dof-production` to the main branch. Set the variable `CLOUDFLARE_ACCOUNT_ID` and secret `CLOUDFLARE_API_TOKEN` there. The token needs Workers Scripts Edit for the hosting account. Only the publish step receives it. The sync job uses its own environment for VPUniverse credentials.

The publisher builds `--ic-site` from the tested commit and checks it still matches main. [deploy.mjs](dof-studio/deploy.mjs) uses Wrangler versions to update the existing Worker without changing routes or deploying IC. It records the previous version and compares the public HTML, game feed and headers against the build. If verification repeatedly fails and the uploaded version is still active, it restores the previous version and fails the run. Check the Actions log before retrying. The database commit remains on main.

## Initial IC and DOF rollout, after approval

1. **IC first.** Coordinate the release with the IC owner. Build both sites from clean, approved commits. For IC, run `npm test` on Node 24, then bundle with its explicit `wrangler.jsonc`. Include the reviewed intro assets, DOF handler, guarded route and flag pass-through. Exclude unrelated cabinet or plugin work. Record the existing version IDs, routes and bindings for both Workers before publishing. Review private data retention, user deletion and recovery. The prototype stores one project per player with a 1 MiB request limit. It has no self-service deletion or version history.
2. Publish the reviewed **kiki-ic** Worker on `ic.kiki-pinball.com/*` with the string variable `DOF_SETUP_ENABLED=true`. Preserve all existing bindings and settings, especially the IC web client, `PLAYERS`, class `Players` and instance `ic-v1`. The first authenticated read initializes the private `dof_setups` table in the existing SQLite store. No new OAuth client, shared-domain cookie, DNS record, login secret or additional Durable Object is expected.
3. Check the exact route `https://ic.kiki-pinball.com/api/dof/setup` first. Only the DOF origin should receive credentialed CORS responses. Verify OPTIONS, unauthenticated 401, refusal of other origins and authenticated reads and writes with approved test players and synthetic data. Check revision conflicts and different-player isolation. DOF opens `https://ic.kiki-pinball.com/#start` in a separate tab. Sign-in and sign-out stay on IC. Return to DOF to recheck the session.
4. **DOF second.** After the endpoint passes, publish **kiki-dof** on `dof.kiki-pinball.com/*` using the reviewed `dist/wrangler.ic.json` and `dist/ic-site/`. The generated header and page policies both add only the exact IC setup URL for connections. Preserve the existing routes and underlying custom domains. No changes to the apex site or shared preview Worker are needed.
5. Verify the public root matches the approved HTML and response headers. Confirm `/dof-games.json` returns the approved game data directly over HTTPS with no sign-in or redirect. Compare the response with the built file and check Gadget can preview it offline after saving. Test **Use Kiki login → Open IC setup**, import confirmation, save and restore, two users, sign-out and expiry, concurrent edits, offline fallback, and advanced editor navigation. A guest project is never silently copied to an account. The player must open their IC workspace before importing. Returning to local mode closes the DOF workspace and leaves the IC session signed in.

If IC verification fails before DOF is released, stop and restore the recorded prior IC version. After both releases, restore the recorded prior DOF version first, then disable the IC flag or restore the recorded prior IC version. Keep the existing routes, bindings and SQLite rows. Confirm the setup API is unavailable, IC sign-in still works and DOF opens offline projects. Any release or rollback requires separate authorization.

## Branding

The bundled mark, brand stylesheet and Anton font come from Kiki-pinball/kiki-website at 0223774. The mark and font are byte-identical to the IC copies. The Anton license accompanies the font and is embedded in each HTML build. The header uses the same Kiki mark, italic Anton title, pink suffix and purple background as IC. The decorative wings are separate artwork and are omitted here.
