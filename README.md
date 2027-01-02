# Kiki DOF

Edit DirectOutput rules, map cabinet ports and generate configuration files. By default the editor keeps cabinet settings in the browser. The connected build offers a separate Kiki IC workspace.

## Patch existing configs

Choose **Patch existing configs**. Drop your original DOF ZIP or the complete labeled INIs from your active cabinet. Keep the `[Colors DOF]` section even for mono or no-feedback configurations. VPX can skip the entire game list when it is missing. Installed files preserve edits that a fresh upstream download cannot contain. Include the matching cabinet JSON for combinations and DirectOutputShapes.xml for shape effects. Confirm any missing output limits. Files stay on your device.

Review the wiring and select games. To replace a differing row, open **View details** and select the game ID and controller file. Other rows stay as they are. The download contains only changed INIs. Close VPX, install the original export first if updating, then extract the patch into the active DOF folder. Restore the original inputs to undo. Reapply after a fresh upstream export.

For the reviewed Kiki conversions, Aerosmith Pro and The Munsters Pro require their corrected, same-name VBS files from the table maintainers. Verify availability before installing. King Kong refers to the December 22 Full C VPMU conversion. A config patch never includes table scripts or VPX files.

See the [VPX test results](PATCHER-PLAN.md#local-verification-record) before choosing a table version. The tested Foo Fighters Pro and Venom Pro scripts stop during initialization even though DOF finds the correct game.

## Optional Windows Gadget workflow

In Full Gadget, open **Troubleshooting → DOF configurations**. Check the displayed path against the VPX installation you use. Choose the folder containing the active controller INIs if needed. Select **Cabinet JSON** for named combinations. Use **Check DOF updates** to preview the latest definitions. Confirm any missing hardware limits. With VPX closed, select games and click **Update selected games** once. If no files need changes, use **Save choices**.

Gadget remembers your games. Future updates can replace rows Gadget wrote if they still match. Personal edits and individual deletions stay in place. Use **View details** to replace or restore a specific row. New games start unchecked. Offline, Gadget uses your last saved definitions or the ones it shipped with.

**Keep selected games updated automatically** starts off. To enable it, check the box before saving. Gadget checks for new definitions at launch and watches the approved folder for fresh exports while running. It waits for VPX to close. If the wiring changes or a controller goes missing, open **DOF configurations** to review the paused update. The patched INIs work with Gadget closed.

Uncheck the box to stop automatic updates immediately. To revert the last change, choose **Undo last patch**. Undo also turns off automatic updates. If a patched file has changed since then, Gadget leaves it alone. A later update replaces the previous undo history.

## Shared JJP definitions

[Harry Potter AE](database/tables/harry-potter-ae.json) uses `harrypotter_ae` and the VPX alias `kiki_harrypotter_ae-01.27`. Both editions on the same 01.27 profile use that alias. Choose Harry Potter in **Patch existing configs** to add it to your cabinet INIs.

The Members VPX plugin must support JJP driver feedback. The rules use board 0 IO numbers for solenoids and the machine catalog's switch numbers for targets. The start lamp is S78. The wand release triggers a short strobe, the Death Eater kickback lights the left side green and the launcher sends gold up the right side. The effects use cabinet positions and brightness settings. Physical cabinet testing is still pending.

## Shared SPIKE 2 definitions

These games use the signal numbers in the machine manual. Any emulator that sends the same signals can use the primary ID. DOF Studio generates the same rules for each supported Kiki firmware alias. These are community IDs, with no claim of official PinMAME registration.

| Game definition | Primary ID |
| --- | --- |
| [Aerosmith Pro](database/tables/aerosmith-pro.json) | `aero_pro` |
| [Dungeons & Dragons LE](database/tables/dungeons-and-dragons-le.json) | `dnd_le` |
| [Foo Fighters Pro](database/tables/foo-fighters-pro.json) | `ff_pro` |
| [John Wick LE](database/tables/john-wick-le.json) | `jw_le` |
| [Jurassic Park LE](database/tables/jurassic-park-le.json) | `jpark_le` |
| [King Kong LE](database/tables/king-kong-le.json) | `kkong_le` |
| [The Munsters Pro](database/tables/munsters-pro.json) | `munsters_pro` |
| [Venom Pro](database/tables/venom-pro.json) | `venom_pro` |

Flippers, slingshots, shaker, target hits and lights follow machine events. Colors, matrix patterns and the assignment of mechanisms to cabinet positions are editable choices. Check them on your cabinet. To [add a definition](CONTRIBUTING.md#add-a-game), contribute one JSON file. **Contribute** links each published record to its source.

## Run locally

Use Node.js 22 or newer. From the repository root, run `node dof-studio/build.mjs` and open `dist/index.html`. The same file runs offline or on a static web server. No package installation or account is needed to build it.

## Prepare the DOF website

Run `npm test --prefix dof-studio` with the test dependencies installed. For the connected site, follow the [IC-first rollout plan](ROLLOUT.md) and use `node dof-studio/build.mjs --ic-site`. The resulting `dist/wrangler.ic.json` targets only `dist/ic-site` on `dof.kiki-pinball.com/*`. The separate `--site` build and root Wrangler configuration serve the standalone editor without IC.

## Set up a cabinet

Choose **Set up a cabinet**. Select a picture and press **Continue**. With a keyboard, Tab into the grid, use the arrow keys to choose a controller, then Tab to **Continue**. **Identify by photo** lets you search by name or maker and inspect larger pictures offline. Check the firmware and controller number before choosing. Review the connection before saving. **Back** lets you change the previous answer.

After choosing a controller, drag the cabinet to rotate or tilt it. **Top** and **Front** give straight views. **3D** restores the starting angle. **Devices** hides or shows the hardware drawings. Each drawing shows one possible device for a DOF effect.

Hold the middle mouse button and drag to pan, even over a device. Use the wheel over the cabinet or **+** and **−** below the drawing to zoom. **Reset view** centers the cabinet and restores the starting angle and 100% zoom without moving devices. Three- and five-flasher sets start on the backbox roof unless they already have saved positions.

Drag a device from the **Toolkit** onto a cabinet surface. You can also select it and tap a destination or use the arrow keys. Search by effect or hardware name. **Mine** shows placed and connected devices. **Save layout** stores positions in your project. Reopen them in **Cabinet view**.

**Guides** traces the mounting point from the lower front-left corner of the cabinet box. X runs right, Y runs toward the back, and Z runs up. The estimates are in millimeters, with the legs excluded from the height.

Drag for rough placement. Use **−** or **+** beside an axis to move 1 mm, or type a whole number and press Enter. Escape cancels an unfinished edit. **Undo** reverses the last move. **Reset position** returns only the selected device to its suggested location.

The drawing uses estimated dimensions. Positions are visual notes, one per DOF toy. Older flat layouts are projected onto the nearest corresponding panel. Moving a device never changes a port, trigger or LED matrix configuration. Use **Connect** to assign ports.

The [photo catalog](dof-studio/controllers/photos.json) lists sources and matching DOF controller IDs. Redistribution permission has been confirmed for the 16 included photos.

Select a controller and open **What is…?** to see what its port number means. **Where do I look?** points to the board, output settings or lighting configuration. See the [DOF controller reference](https://directoutput.github.io/DirectOutput/outputcontrollers_builtin.html) for lighting channel examples and [Cleveland Software Design’s setup guide](https://pinball-docs.clevelandsoftwaredesign.com/docs/DOF/configuring/) for PinOne.

Under **My connections**, choose **Add a connection** for a board already in the project or **Add another controller** for a different board. Match the controller number to your DOF configuration. You can add Ledwiz 2 before Ledwiz 1.

Use **Save files** to download your project. **Full editor** opens the complete workspace in dark mode by default. Choose **Light mode** or **Dark mode** in the header. This preference stays in your browser.

## Use variables

In **Full editor → Variables**, expand **Built-in variables** to see the names and current values sent to DOF. The eight SPIKE 2 definitions use the cabinet's target pulse, five back flasher positions and two back strobe settings. For a matrix, assign **PF Back Flashers MX** and **PF Back Strobe MX** individually or in a combination. **PF Back Effects MX** controls the separate game animations.

- **Cabinet** — Choose **Edit variables**. Enter one definition per line, for example `cabFlash=Gold F100`. Save and use `S5 @cabFlash@` in a lighting rule. Edit the value to change every use in that cabinet. Delete the line to remove it.
- **Game** — In **Games**, select the game and choose **Table Variables** in the toy list. Enter `cabFlash=Red F100/hit=80 I30` and save. DOF uses the red flash for that game and its aliases. Other games still use gold. Use `@hit@` in a target rule. **Restore** returns to the published definitions.

Names are case-sensitive. Use `name=value` without commas. In a table definition, enclose values containing a slash in braces, as in `hits={S1/S2}`. A table can override built-ins. Cabinet custom names must be distinct from built-ins. Save a Studio project to keep all changes. Importing labeled INIs can recover custom names and matching table overrides for known games. Review conflicts between controllers before accepting.

## Combine outputs

In **Full editor** open **Combinations**, choose **New combination** and select the effects. Assign its name in **Port assignments**. Mono combinations use one port. RGB and addressable MX effects can share a three-port span. Choose its first port. For example, combine PF Back Flashers MX with PF Back Effects MX on the back matrix. Matrix effects require compatible hardware.

Each effect retains its own brightness settings. A game with no active RGB members emits three zeroes. Three explicit channel rules can combine channel by channel. If another member uses a single color expression for that game, change the conflicting rule or assign separate outputs before generating.

## Connect a VPX game

Select **Browse games → Inspect a VPX table** or use the same button in **Games** in the full editor. Choose the active `.vbs` file when one overrides the table, or the `.vpx` file otherwise. Select a matching game to inspect its rules. Expand a group to see the handler, line, statement, event and state, or choose **Save text report**. The first 100 entries per group appear on screen. The report includes all matches, with each statement shortened to 320 characters.

The reader follows the compound file directory to `GameStg/GameData` and reads the embedded [VPX script record](https://github.com/vpinball/vpinball/blob/master/src/parts/pintable.cpp). It reads plain text only and never runs or saves the table. It looks for `DOF`, `DOFALT`, `KikiDOF`, `SoundFXDOF` and `SoundFXDOFALT`. It lists `B2SSetData` separately as indirect. Literal calls suggest possible events. The reader cannot establish which paths run, resolve variables, infer custom helper behavior or see live ROM events and other files. It recognizes quoted LoadKiki profiles and simple profile constants declared before use. Unsupported containers, protected or missing scripts and oversized streams may be unreadable. Limits include 16 MiB of GameData and 4 MiB of script.

Choose **Browse games** and search for the game ID. **How VPX connects** shows which IDs share rules. For example, Flipper Left is toy 8 in the catalog. The AC/DC rule for `acd_170` uses coil `S15`, while Medieval Madness uses `S48`. Both use the same cabinet port you assigned to toy 8.

Use **Add a game** for a missing ID or **Add an effect** for an existing game. Paste a literal `cGameName` assignment or a `LoadKiki` line to identify a game. The guide accepts one signal for an unused single-channel effect. Use the full editor for RGB or more complex rules.

For example, `LoadKiki "MYGAME_LE/1.15.0"` selects `kiki_mygame_le-1.15.0`. Kiki forwards machine signals automatically. For custom left slingshot feedback, first check the existing hit handler. If it already calls `KikiDOF 103, DOFPulse`, map Slingshot Left to `E103`. Otherwise verify the number is free and add the call once in that handler if needed. The guide reads pasted text and saves local rules. It never runs code or changes the VPX file. For shared definitions, use a stable game ID and add each compatible Kiki ID as an alias.

## Bring an existing setup

1. Keep a copy of your working configuration. Select **Import my setup** on the start page or **Import** in the editor. Choose a cabinet JSON and its matching output ZIP together, a saved Studio project, or labeled INI files with their original names.
2. Review the comparison before accepting. It checks each supplied INI against the generated bytes. Include separate table and template exports for personal edits. Templates start inactive. INI headers alone cannot recover every setting or custom rule.
3. Select **Browse games** to search by title, ROM or alias. Pick an effect, then expand **Rule and output**. Choose **Edit in full editor** to change a rule. **Save rule** changes your cabinet. **Restore** removes that override.
4. Under **Save files**, use **Save my project** for a private copy or **Generate a ZIP** for the output. Check wiring and limits before using it. The editor never installs files.

## Try account saves locally

Run `node dof-studio/build.mjs --mock-ic` and open `dist/ic-preview.html`. Use synthetic files. Select Sky or River, choose **Use Kiki login → Open IC setup**, review an import, and confirm **Use and save**. Switch players and switch back to check restoration. This simulation stores each demo player's setup in browser storage, separate from the normal offline project. It offers no authentication or privacy on a shared computer. The standalone editor and simulations have no IC network transport.

With both repositories side by side, run `node dof-studio/account-test.mjs --ic` on Node 24 to exercise the client and IC handler together in memory. Run `node --test tests/dof.test.mjs` in kiki-ic for endpoint tests. Only the reviewed project and subsequent saved edits belong in the private workspace. Raw source files and VPX reports stay out of the project.

See the [rollout plan](ROLLOUT.md) for the connected build, IC prerequisites, deployment order and rollback.

## Source

| File | Contents |
| --- | --- |
| [Game rules](database/tables/) | One JSON file per game, with ROM names, aliases and toy IDs |
| [Catalog](database/catalog.json) | Toys, controllers, colors, variables and MX settings |
| [Output expansions](database/outputs/) | Generated forms of specific original rules for normal, dimmed and button output |
| [Engine](dof-studio/engine.js) | Templates, port mapping, rule evaluation, INI and ZIP generation |
| [Importer](dof-studio/import-core.js) | Cabinet, device, table, ZIP and INI input |
| [History](database/history.json) | Original submissions, approvals, comments and dates |

The baseline comes from the VPUniverse DOF Config Tool, revision 5606, captured December 25, 2026. It contains 1,612 tables, 1,794 ROM names, 48,709 nonempty rules and 5,589 history entries. The history preserves contributor and reviewer credit. The generator is an independent implementation.

### Updating the shared database

[Sync public DOF games](.github/workflows/dof-sync.yml) checks the [VPUniverse revision](https://configtool.vpuniverse.com/api.php?query=version) daily at 07:27 UTC and on manual dispatch from main. The newest entry in [history](database/history.json) gives the installed database revision. When it changes, Chrome signs in, follows the new approvals and reads only the public configuration column for each affected game. The job checks the history and game counts, runs the Studio tests and pushes the numbered game files, ROM order and credits together. A failed import or test leaves main and the live site unchanged.

After a successful update, GitHub builds and publishes that exact commit to [Kiki DOF](https://dof.kiki-pinball.com/). It checks the live page, game feed and HTTP headers. To retry a deployment after a successful database push, run the workflow on main with **Test and publish main even when the database is current** selected. See the [deployment procedure](ROLLOUT.md#automatic-database-updates).

Use a verified DOF Config Tool account with permission to republish the public data. Store its login and password as `VPU_LOGIN` and `VPU_PASSWORD` in the GitHub environment `dof-sync`, restricted to the main branch. When the database is current, scheduled runs skip sign-in and manual runs verify the latest approval and public game without writing files. Cabinet downloads, personal rules and the separately authored patcher games stay outside this import.

With those environment variables set, Chrome installed and Studio dependencies available, run `node dof-studio/upstream.mjs` to preview the update. Add `--apply` to write it locally, then run `npm test --prefix dof-studio`. If the job reports a missing approval, a new toy or a ROM conflict, resolve the discrepancy and rerun the workflow. Keep the history and game files at the same revision.

[Add a game or change a rule](CONTRIBUTING.md)
