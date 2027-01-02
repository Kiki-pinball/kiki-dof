# DOF game patcher delivery plan

**Proposed outcome** — Players keep their existing DOF Config Tool workflow. After downloading a cabinet update, they can add the games in this repository in one local step. The website provides the first release. Gadget later offers the same operation on installed files with optional automatic updates.

## What players will do

1. Open **Patch existing configs** on the DOF site. Use the installed controller INIs to preserve local edits, or drop a fresh upstream ZIP to patch that export. A fresh ZIP cannot recover edits found only on the cabinet. No login or cabinet recreation is required.
2. Review detected controllers, unresolved settings and games to add, update or keep. Supply the matching cabinet export if a combination or hardware setting cannot be determined from the INIs.
3. Download a ZIP containing only the changed INIs. With VPX closed, extract the patch into the active configuration folder. When using a fresh export, install that export first. Keep the original inputs for recovery.
4. Repeat after refreshing the original configuration. People using Gadget can opt in to have this step handled locally.

Keep **Full editor**, new cabinet setup, saved projects and contribution tools available. A patch operation must leave those projects untouched. There is no new account requirement, cabinet upload, upstream login integration or replacement game database.

## Starting point

- Shared definitions cover [SPIKE 2](README.md#shared-spike-2-definitions) and [JJP](README.md#shared-jjp-definitions). [Contribution rules](CONTRIBUTING.md#add-a-game) describe the signal conventions. The game list must come from validated named records, independently of the numbered reference catalog.
- [Importer](dof-studio/import-core.js), [generator](dof-studio/engine.js) and [registry](dof-studio/records.js) already handle much of the work. The current editor generates a full catalog. The patcher needs a narrower operation that renders selected games against the supplied wiring and edits only the corresponding lines.
- A four-controller dry run found 19 missing IDs and two differing IDs per controller. This demonstrates the merge approach on one layout. It does not establish that every cabinet can be reconstructed from headers.
- VPX's [libDOF lookup](https://github.com/vpinball/libdof/blob/master/src/globalconfiguration/GlobalConfig.cpp#L44-L141) selects one INI per controller. Plan for ordinary INIs that work with existing players. Supplementary files could be proposed upstream separately.

## Release 1 — Browser patcher

### 1. Agree on what may change

- [x] Use the original file bytes as the starting point. Preserve filenames, encoding, BOM, line endings, comments, order, controller numbers, empty ports, combinations, colors, global variables, unrelated game rows and unknown sections. Keep normal and no-feedback files distinct.
- [x] Only add or explicitly update selected game IDs in `[Config DOF]` and their required rows in `[TableVariables]`. Match complete IDs case-insensitively. Group primary names and aliases for review. Never claim a game by prefix or change every `kiki_` row.
- [x] Keep existing differing rows by default. Show exact changes by game, ID and controller. Treat game rules and related table variables as one decision. Warn about differing versions across boards. Never silently migrate or remove an alias.
- [x] Define supported inputs using small synthetic fixtures. Keep real cabinet exports, ROMs, table scripts and account data out of the repository.

**First deliverable** — A headless preview for one labeled INI with hand edits, newer upstream games and a conflicting alias. Assert the exact proposed additions, unchanged rows and conflicts before implementing writes.

### 2. Implement one reusable patch operation

- [x] Extract selected-game rendering from the existing engine. Reuse toy widths, dimming, target variables, RGB/MX combinations and no-feedback behavior. Keep parsing, preview and application independent of browser UI and filesystem access.
- [x] Resolve the physical port map from the header and, when supplied, matching cabinet JSON. Confirm controller identity, occupied spans and combination membership. Preserve cabinet limits. If a necessary value is unknown, ask for the missing mapping or settings. Never silently use an example cabinet or guess an output.
- [x] Check that every required color, variable and shape can resolve in the supplied configuration. Report unsupported inputs, duplicate IDs and ambiguous layouts before download. Keep valid files unchanged if another file blocks a complete patch.
- [x] Produce a preview of changes and apply that exact preview to the same input. Insert rows inside the correct section. Use the original bytes for everything outside the approved edits. Omit unchanged files and return **Already up to date** when appropriate.

| Input state | Default action |
| --- | --- |
| Selected ID missing, mappings complete | Add it |
| Existing row and variables match | Leave it alone |
| Existing row differs, ownership unknown or edited | Keep it and offer a comparison |
| Previous Gadget-managed row still matches its last applied value | Eligible for an opted-in update |
| Ambiguous port, duplicate row or unresolved dependency | Explain what is missing and withhold the affected patch |

**Exit test** — Applying the same patch twice makes zero additional changes. A byte comparison proves that every unrelated span survived. A refresh with a newer upstream export retains all its new rows.

### 3. Make patching the main path

- [x] Add **Patch existing configs** to the [start screen](dof-studio/guide.inc). Reuse the file picker and drop area. Keep processing local, including for signed-in users.
- [x] Show detected files, a game selection list, conflicts and totals. Allow users to keep their version or accept the proposed game changes. Show exact affected IDs and ports on demand.
- [x] Download changed INIs only, with their original names. Explain where to extract them, how to revert and when to reapply. Keep full configuration generation a distinct action.
- [x] Document the two script exceptions, Aerosmith Pro and The Munsters Pro. Identify the reviewed King Kong conversion explicitly. No table file belongs in a cabinet patch.
- [x] Verify that a script-only update works with the downloaded table packages.
- [ ] Confirm where maintainers will distribute the corrected scripts before advertising those versions as ready.

**Exit test** — A new visitor can patch a supported ZIP without signing in or opening the editor. A returning visitor can cancel or finish without altering their saved project. The offline page works with the same inputs.

### 4. Prove compatibility and release

- [x] Extend the existing DOM, importer and generator tests. Cover plain INIs and ZIPs, multiple boards, sparse ports, named combinations, mixed RGB/MX, muted files, non-ASCII comments, line endings, missing dependencies, conflicts, cancellation, reapplication and rollback. Verify the full editor still passes its original reference checks.
- [x] Replay the four-controller export privately. Confirm the two differing aliases are kept by default and can be updated explicitly. Check pre-existing Deadpool and Pokémon rows byte for byte. Repeat with an independently wired cabinet and a matrix using flashers, strobe and effects together.
- [ ] Test each shared game in VPX. Record the active script, firmware, ID selected by DOF, applicable outputs and result. On physical hardware verify left/right orientation, target timing, shaker limits, flasher placement, MX layers, no-feedback mode and outputs returning to idle on exit. Distinguish tested hardware from untested combinations.
- [x] Run the existing Studio suite, LedWiz reference comparison and connected account tests.
- [ ] After release authorization, publish only the reviewed hosted candidate using the [deployment procedure](ROLLOUT.md). Confirm the public download against a synthetic fixture and verify existing sign-in and editor access. Retain the prior site version for rollback.

**Release gate** — Publish the supported input list and tested games. The browser workflow is independently useful even if Gadget work stops here.

## Release 2 — Optional Gadget integration

### 5. Ship manual preview and apply first

- [x] Prove the shared patch operation can run locally in Gadget using its existing runtime facilities. Start with the existing Windows WebView2 integration and a bundled local script. Keep file access in native code. Compare output bytes against the browser fixtures before committing to that integration. Keep unsupported platforms on the browser path.
- [x] Find the active VPX DOF configuration directory, accounting for multiple installations and custom paths. Offer a folder picker when ambiguous. Show the resolved path and reuse the same game and conflict decisions as the browser.
- [x] Add **Check DOF updates**, **Apply** and **Undo last patch**. Recheck inputs immediately before writing. Defer while VPX is playing, files are still being extracted or a controller file is locked. Stage changes and recover interrupted multi-file writes. Keep only the prior changed rows and file identity needed for undo. Never undo over subsequent user edits.
- [x] Test Public and Members Gadget with the paired Gadget test command. Verify wrong-folder selection, read-only files, interrupted writes, undo, offline operation and identical web/Gadget output.
- [x] Verify normal play with Gadget closed. Dungeons & Dragons LE reached the end of ball one with the patched INI loaded.

**Exit test** — A manual patch and undo restore the original INIs byte for byte. Later player edits survive an attempted undo. A failed apply leaves no partially updated cabinet.

### 6. Enable opt-in refresh

- [x] Offer **Keep selected games updated automatically**, off by default. Remember the approved folder, selected games and last applied values per controller. Check at launch and after a completed configuration refresh. Avoid continuous rescans and repeated notifications.
- [x] Reapply missing selected rows after a recognized upstream refresh. Treat an individual deletion as a possible user edit. Update unchanged managed rows only. Keep personal edits without interrupting updates to other rows. Pause quietly on changed wiring, missing files or ambiguous settings. Show the reason next time the player opens the tool. Disabling automation stops further writes.
- [x] Preview, apply and undo remain available with automation disabled. Ship a known-good catalog with Gadget. Publish reviewed game data with the website. **Check DOF updates** previews the catalog. **Update selected games** saves permission for unchanged rows Gadget writes without a second prompt. Only opted-in players get automatic checks. Fall back to saved or bundled definitions on validation or network failure.

**Release gate** — Replace the INIs with a fresh upstream export, confirm one clean reapplication, edit a managed row by hand and verify that it survives the next refresh. Test disabling the feature, restarting Gadget and recovering from a failed update. Release only after approval.

## Local verification record

### Adding and maintaining a game

An end-to-end trial exported a new game and one alias from Studio, then placed just the exported JSON in the tables directory. The offline page, hosted candidate and Gadget document all discovered it. Selecting only that game produced identical INIs from the browser ZIP and Gadget edits, including the unrelated original row. Changing the rule in the JSON updated both game IDs on the next opted-in check. The following check produced no changes. Gadget requested review when the player edited a rule and when the definition disappeared. Removing the test record reproduced the original offline page and Gadget bundle byte for byte.

The signed-in ZIP test cancelled one review and downloaded the next patch. Neither review made an account request. Reopening the saved setup returned the original data. Separate tests covered sparse RGB port ranges, empty and circular variable references, reduced strobe intensity in a no-feedback INI and retaining previously approved limits when new wiring required another setting.

The [Metallica lighting comparison](dof-studio/patch-test.mjs) exercised all 13 addressable outputs from [the original table](database/tables/742.json) as a contribution. The generated expressions matched the reference, including standard and HD effects and three shapes. Reapplication produced no changes. This comparison used the original signals and establishes no compatibility with Remastered.

### Delivery and cabinet checks

The offline site and the embedded Gadget document use the same patch code. Studio, the LedWiz reference comparison and the in-memory IC contract passed. The Gadget document test exercised review, opt-in, a catalog update, repeat application, changes to managed rows, a missing controller and disabling updates. It sends messages to a simulated native host.

The paired Windows suite passed 43 Public and 25 Members tests. The native file test covered locked and read-only files, a wrong folder, persisted opt-in, stale edits, rollback, interruption recovery and exact undo. Both builds contained byte-identical patch documents. The installed Public Gadget watched a temporary controller INI with test preferences. At startup it applied the expected edits. Replacing the file while Gadget was running triggered one reapplication, kept a new upstream row and preserved a later manual edit. After restarting with the saved opt-in disabled, both the initial file and a subsequent replacement stayed unchanged. The checkbox and its messages were tested in the document harness.

Private replay on four controllers added 19 IDs per file and kept the two differing Dungeons & Dragons and Jurassic Park aliases. Explicit replacement also passed. Deadpool and Pokémon rows were byte-identical in both runs, inverse edits restored every input, and a second pass produced no changes. A separate 25-assignment controller passed twice. A third export stopped at an unknown named combination and requested a layout. These were in-memory checks with test limits. A synthetic matrix combined MX flashers, strobe and effects.

VPX 10.9 and libDOF 0.5.8 ran with both Gadget editions closed. The test used a two-port patch generated in no-feedback mode. The active INI contained zero output commands for both flippers. Logs showed that the initial B2S ID could be followed by the Kiki ID. The decisive message was libDOF confirming a matching game configuration. A separate run without `[Colors DOF]` failed to load the game list. The patcher now requires that section.

Each row records the game ID from the script. A match means libDOF confirmed that exact ID. VPX captured attract mode on the three tables that started. With Gadget still closed, the local Kiki control interface supplied coin, Start, flipper and Action inputs. The driver events below came from the emulated game. They do not measure cabinet output. No physical controllers were detected, so feedback timing, placement, intensity and shutdown still need cabinet tests.

| Edition | Script | DOF ID | VPX result |
| --- | --- | --- | --- |
| Aerosmith Pro | Corrected VBS | `kiki_aerosmith_pro-1.16.0` | Matching ROM unavailable |
| Dungeons & Dragons LE | Embedded | `kiki_dungeons_and_dragons_le-1.11.0` | Matched, both flipper drivers fired and released, right flipper changed character selection, Action triggered the auto-plunger, ball one ended with a 34,180 bonus |
| Foo Fighters Pro | Embedded | `kiki_foo_fighters_pro-1.06.0` | Matched, script stopped on missing trough sensors 15–21 |
| John Wick LE | Embedded | `kiki_john_wick_le-1.02.0` | Matching ROM unavailable |
| Jurassic Park LE | Embedded | `kiki_jurassic_park_le-1.16.0` | Matched, attract capture passed, coin, Start and both flipper switches registered on two runs, no ball serve observed |
| King Kong LE | Embedded, December 22 Full C VPMU | `kiki_king_kong_le-1.03.0` | Matched, started a game, gong and trough fired, ball reached the shooter lane |
| The Munsters Pro | Corrected VBS | `kiki_munsters_pro-1.28.0` | Matching ROM unavailable |
| Venom Pro | Embedded | `kiki_venom_pro-1.07.0` | Matched, script stopped on undefined `GameOnSolenoid` |

### Table script updates

For Aerosmith Pro and The Munsters Pro, the downloaded releases contained a VPX and a same-name VBS. The local VPX files matched their respective releases byte for byte. Each corrected script passed a separate in-memory ZIP round trip with exactly one entry, the original VBS filename and the corrected bytes. The cabinet patch contained neither scripts nor tables.

The table maintainer can ship `Aerosmith Pro (Kiki).vbs` or `The Munsters Pro (Kiki).vbs` with the matching release. With VPX closed, replace the matching sidecar beside the VPX. Preserve any personal script edits first. To revert, restore the original VBS from that release. These packages still need a confirmed distribution location and play testing with the matching firmware.

Publication and post-deployment checks are separate release steps.

## Verification commands

Run the existing checks from the DOF repository root with the sibling IC checkout available.

```sh
npm test --prefix dof-studio
node dof-studio/database-test.mjs --reference
node dof-studio/account-test.mjs --ic
```

For Gadget changes, run `python -B tools/build_windows.py --test gadget` from the workspace root. Keep the fixture comparisons, physical cabinet results and release checks distinct.

## Ongoing game maintenance

Each new game follows the [one-file contribution process](CONTRIBUTING.md#add-a-game). Review the signal map, aliases, required variables and cabinet test results. Verify the game appears in the patch preview and a second run changes nothing. Publish it with the website and include it in the next Gadget bundle. If the upstream tool adopts a game, compare its rows first and offer to stop managing that game without deleting the player's configuration.

**Finished means** a player can refresh their original DOF configuration, retain personal changes, add the supported games through either path and recover cleanly. A contributor can add the next game without editing either interface or the patch algorithm.
