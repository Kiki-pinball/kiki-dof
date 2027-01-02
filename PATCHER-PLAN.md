# DOF game patcher delivery plan

**Proposed outcome** — Players keep their existing DOF Config Tool workflow. After downloading a cabinet update, they can add the games in this repository in one local step. The website provides the first release. Gadget later offers the same operation on installed files with optional automatic updates.

## What players will do

1. Open **Patch existing configs** on the DOF site. Use the installed controller INIs to preserve local edits, or drop a fresh upstream ZIP to patch that export. A fresh ZIP cannot recover edits found only on the cabinet. No login or cabinet recreation is required.
2. Review detected controllers, unresolved settings and games to add, update or keep. Supply the matching cabinet export if a combination or hardware setting cannot be determined from the INIs.
3. Download a ZIP containing only the changed INIs. With VPX closed, extract the patch into the active configuration folder. When using a fresh export, install that export first. Keep the original inputs for recovery.
4. Repeat after refreshing the original configuration. People using Gadget can opt in to have this step handled locally.

Keep **Full editor**, new cabinet setup, saved projects and contribution tools available. A patch operation must leave those projects untouched. There is no new account requirement, cabinet upload, upstream login integration or replacement game database.

## Starting point

- [Shared definitions](README.md#shared-spike-2-definitions) cover eight editions and 13 versioned aliases. [Contribution rules](CONTRIBUTING.md#add-a-game) describe the signal conventions. The game list must come from validated named records, independently of the numbered reference catalog.
- [Importer](dof-studio/import-core.js), [generator](dof-studio/engine.js) and [registry](dof-studio/records.js) already handle much of the work. The current editor generates a full catalog. The patcher needs a narrower operation that renders selected games against the supplied wiring and edits only the corresponding lines.
- A four-controller dry run found 19 missing IDs and two differing IDs per controller. This demonstrates the merge approach on one layout. It does not establish that every cabinet can be reconstructed from headers.
- VPX's [libDOF lookup](https://github.com/vpinball/libdof/blob/master/src/globalconfiguration/GlobalConfig.cpp#L44-L141) selects one INI per controller. Plan for ordinary INIs that work with existing players. Supplementary files could be proposed upstream separately.

## Release 1 — Browser patcher

### 1. Agree on what may change

- [ ] Use the original file bytes as the starting point. Preserve filenames, encoding, BOM, line endings, comments, order, controller numbers, empty ports, combinations, colors, global variables, unrelated game rows and unknown sections. Keep normal and no-feedback files distinct.
- [ ] Only add or explicitly update selected game IDs in `[Config DOF]` and their required rows in `[TableVariables]`. Match complete IDs case-insensitively. Group primary names and aliases for review. Never claim a game by prefix or change every `kiki_` row.
- [ ] Keep existing differing rows by default. Show exact changes by game, ID and controller. Treat game rules and related table variables as one decision. Warn about differing versions across boards. Never silently migrate or remove an alias.
- [ ] Define supported inputs using small synthetic fixtures. Keep real cabinet exports, ROMs, table scripts and account data out of the repository.

**First deliverable** — A headless preview for one labeled INI with hand edits, newer upstream games and a conflicting alias. Assert the exact proposed additions, unchanged rows and conflicts before implementing writes.

### 2. Implement one reusable patch operation

- [ ] Extract selected-game rendering from the existing engine. Reuse toy widths, dimming, target variables, RGB/MX combinations and no-feedback behavior. Keep parsing, preview and application independent of browser UI and filesystem access.
- [ ] Resolve the physical port map from the header and, when supplied, matching cabinet JSON. Confirm controller identity, occupied spans and combination membership. Preserve cabinet limits. If a necessary value is unknown, ask for the missing mapping or settings. Never silently use an example cabinet or guess an output.
- [ ] Check that every required color, variable and shape can resolve in the supplied configuration. Report unsupported inputs, duplicate IDs and ambiguous layouts before download. Keep valid files unchanged if another file blocks a complete patch.
- [ ] Produce a preview of changes and apply that exact preview to the same input. Insert rows inside the correct section. Use the original bytes for everything outside the approved edits. Omit unchanged files and return **Already up to date** when appropriate.

| Input state | Default action |
| --- | --- |
| Selected ID missing, mappings complete | Add it |
| Existing row and variables match | Leave it alone |
| Existing row differs, ownership unknown or edited | Keep it and offer a comparison |
| Previous Gadget-managed row still matches its last applied value | Eligible for an opted-in update |
| Ambiguous port, duplicate row or unresolved dependency | Explain what is missing and withhold the affected patch |

**Exit test** — Applying the same patch twice makes zero additional changes. A byte comparison proves that every unrelated span survived. A refresh with a newer upstream export retains all its new rows.

### 3. Make patching the main path

- [ ] Add **Patch existing configs** to the [start screen](dof-studio/guide.inc). Reuse the file picker and drop area. Keep processing local, including for signed-in users.
- [ ] Show detected files, a game selection list, conflicts and totals. Allow users to keep their version or accept the proposed game changes. Show exact affected IDs and ports on demand.
- [ ] Download changed INIs only, with their original names. Explain where to extract them, how to revert and when to reapply. Keep full configuration generation a distinct action.
- [ ] Document the two script exceptions, Aerosmith Pro and The Munsters Pro. Verify a distribution path for the corrected scripts before advertising those versions as ready. Identify the tested King Kong conversion explicitly. No table file belongs in a cabinet patch.

**Exit test** — A new visitor can patch a supported ZIP without signing in or opening the editor. A returning visitor can cancel or finish without altering their saved project. The offline page works with the same inputs.

### 4. Prove compatibility and release

- [ ] Extend the existing DOM, importer and generator tests. Cover plain INIs and ZIPs, multiple boards, sparse ports, named combinations, mixed RGB/MX, muted files, non-ASCII comments, line endings, missing dependencies, conflicts, cancellation, reapplication and rollback. Verify the full editor still passes its original reference checks.
- [ ] Replay the four-controller export privately. Confirm the two differing aliases are kept by default and can be updated explicitly. Check pre-existing Deadpool and Pokémon rows byte for byte. Repeat with an independently wired cabinet and a matrix using flashers, strobe and effects together.
- [ ] Test all eight editions in VPX. Record the active script, firmware, ID selected by DOF, applicable outputs and result. On physical hardware verify left/right orientation, target timing, shaker limits, flasher placement, MX layers, no-feedback mode and outputs returning to idle on exit. Distinguish tested hardware from untested combinations.
- [ ] Run the existing Studio suite, LedWiz reference comparison and connected account tests. After release authorization, publish only the reviewed hosted candidate using the [deployment procedure](ROLLOUT.md). Confirm the public download against a synthetic fixture and verify existing sign-in and editor access. Retain the prior site version for rollback.

**Release gate** — Publish the supported input list and tested games. The browser workflow is independently useful even if Gadget work stops here.

## Release 2 — Optional Gadget integration

### 5. Ship manual preview and apply first

- [ ] Prove the shared patch operation can run locally in Gadget using its existing runtime facilities. Start with the existing Windows WebView2 integration and a bundled local script. Keep file access in native code. Compare output bytes against the browser fixtures before committing to that integration. Keep unsupported platforms on the browser path.
- [ ] Find the active VPX DOF configuration directory, accounting for multiple installations and custom paths. Offer a folder picker when ambiguous. Show the resolved path and reuse the same game and conflict decisions as the browser.
- [ ] Add **Check DOF updates**, **Apply** and **Undo last patch**. Recheck inputs immediately before writing. Defer while VPX is playing, files are still being extracted or a controller file is locked. Stage changes and recover interrupted multi-file writes. Keep only the prior changed rows and file identity needed for undo. Never undo over subsequent user edits.
- [ ] Test Public and Members Gadget with the paired Gadget test command. Verify wrong-folder selection, read-only files, interrupted writes, undo, offline operation and identical web/Gadget output. Verify normal play with Gadget closed.

**Exit test** — A manual patch and undo restore the original INIs byte for byte. Later player edits survive an attempted undo. A failed apply leaves no partially updated cabinet.

### 6. Enable opt-in refresh

- [ ] Offer **Keep my DOF configurations updated**, off by default. Remember the approved folder, selected games and last applied values per controller. Check at launch and after a completed configuration refresh. Avoid continuous rescans and repeated notifications.
- [ ] Reapply missing selected rows after a recognized upstream refresh. Treat an individual deletion as a possible user edit. Update unchanged managed rows only. Pause on local edits, changed wiring, missing files or ambiguous settings and show the same review used for manual apply. Disabling automation stops further writes.
- [ ] Preview, apply and undo remain available with automation disabled. Ship a known-good catalog with Gadget. Use the existing release process for catalog updates initially. If independent updates are needed, distribute only reviewed, versioned definition data and retain the last working catalog on validation or network failure.

**Release gate** — Replace the INIs with a fresh upstream export, confirm one clean reapplication, edit a managed row by hand and verify that it survives the next refresh. Test disabling the feature, restarting Gadget and recovering from a failed update. Release only after approval.

## Verification commands

Run the existing checks from the DOF repository root with the sibling IC checkout available.

```sh
npm test --prefix dof-studio
node dof-studio/database-test.mjs --reference
node dof-studio/account-test.mjs --ic
```

For Gadget changes, run `python -B tools/build_windows.py --test gadget` from the workspace root. Keep the fixture comparisons, physical cabinet results and release checks distinct.

## Ongoing game maintenance

Each new game follows the [one-file contribution process](CONTRIBUTING.md#add-a-game). Review the signal map, aliases, required variables and cabinet test results. Verify the game appears in the patch preview and a second run changes nothing. Publish it through the normal website and Gadget release paths. If the upstream tool adopts a game, compare its rows first and offer to stop managing that game without deleting the player's configuration.

**Finished means** a player can refresh their original DOF configuration, retain personal changes, add the supported games through either path and recover cleanly. A contributor can add the next game without editing either interface or the patch algorithm.
