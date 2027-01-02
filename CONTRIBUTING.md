# Contributing

## Change one rule

In **Games**, find the title or ROM and select a toy. Compare **Database rule** with **Local rule** and inspect **Output and wiring**. A blank rule disables the toy. Aliases share the same rules.

For a numbered game, open **Table JSON** and download the file. Replace the matching file in [database/tables](database/tables/). The download applies the selected rule to the original table. Other personal edits stay out of the file.

## Add a game

Choose a stable, lowercase game and edition ID. Keep the filename stable too. It identifies the game in saved projects. Use the same ID across emulators only when the signal numbers and behavior match. A code revision with the same wiring needs an alias. A different coil map needs separate rules.

For example, [John Wick LE](database/tables/john-wick-le.json) uses `jw_le` with flippers on `S3` and `S4`. The existing [jw_102h](database/tables/1859.json) uses `S48` and `S46`. Aliasing those two would route feedback incorrectly. Check the controller's actual game ID, including namespace and version. [VPX DOF](https://github.com/vpinball/vpinball/blob/master/plugins/dof/DOFPlugin.cpp) looks for an exact `namespace_key` entry before falling back to the bare key.

Use factory driver (`S`), switch (`W`), lamp (`L`) and GI (`G`) numbers. Reserve `E` for events the table actually sends. Avoid driving one effect from both a coil and its scripted copy. Check the active script, including a same-name VBS override, and verify numbers against each edition's manual. Include the tested IDs and describe any untested effects in your contribution.

Use the cabinet's named variables for standard effects. See [King Kong](database/tables/king-kong-le.json) for the five flasher positions (`@flshemulo@` through `@flshemuro@`), strobes (`@strblft@` and `@strbrgt@`) and target pulse (`@t@`). Keep coordinates for effects with intentional placement. [Table Variables](README.md#use-variables) are stored as rule `"65"`, for example `"65": "accent=Gold/pulse=80 I30"`. A rule can then read `S5 @accent@ F100`. Game exports include these definitions. Keep shared rules independent of private cabinet names. The generator writes a row for each game ID and alias in `[TableVariables]`. DOF resolves these before `[Variables DOF]`.

1. Select **Games → New game**. Enter the title, primary ROM or game ID and any aliases. Use a unique lowercase filename with letters, digits and internal hyphens.
2. Choose a toy and save a rule. For example, `L3 Blue` uses lamp 3 to control a blue light. Check the actual signal number for the table.
3. Open **Contribute → Review JSON** for the game. Save the file under [database/tables](database/tables/). See [the example game](examples/orbit-lab.json). For changes to an existing named game, keep its filename.

Submit the named JSON file to this repository for review. The build discovers it automatically, checks for duplicate identifiers, adds each alias to generated INIs and links the source from **Contribute**. Include a link in the README for a new SPIKE 2 game. A local draft stays in the project until the file is contributed. The public editor receives accepted definitions on its next deployment. Existing local game records take priority over conflicting published entries in that project.

A wiring layout uses **Contribute → Create wiring profile** and [database/profiles](database/profiles/). A [profile](examples/bench-lights.json) contains controller IDs and port assignments. Keep personal projects, cabinet exports and generated files out of the change.

## Author a light show

Start with the events a player can recognize. For example, follow a ramp shot from its entrance to its exit on the side strips, then show the award on the back matrix. Check how the effect looks over the existing background, during multiball and when the game returns to attract mode. Test standard and HD layouts separately. List which effects someone has seen on a cabinet and which have only been checked in software.

For a reissue, first compare the mechanisms and playfield. [Metallica Limited Edition](database/tables/742.json) has an authored show for `mtl_180h`. [Metallica Remastered](database/tables/1874.json) uses a different signal map. Even on similar playfields, an alias would send effects to the wrong events.

1. Credit the original author and identify the source version. Share the toy rules and a mapping of old trigger, physical action, new trigger and evidence. Keep cabinet-specific output columns out of the submission.
2. Verify each trigger against the active script and game. Preserve effect parameters such as layer, duration, position, shape and color. A token such as `L25` can specify a layer inside an effect. A global search and replace can corrupt the show.
3. Identify unmapped triggers explicitly. Check individual alternatives in compound rules. Retain working mechanical rules when only the lights have been reviewed.
4. Test the actual game ID and aliases with the matching shape files. Check overlapping effects, cabinet brightness and return to idle. Record which table, firmware and outputs were tested.

Keep INI updates in the browser patch or optional Gadget workflow. A table script that rewrites cabinet files on launch can overwrite a personal edit or undo an approved change.

## Check the change

Run these commands from the repository root with Node.js 22 or newer.

```sh
node dof-studio/build.mjs --check
npm ci --prefix dof-studio --ignore-scripts --no-audit
npm test --prefix dof-studio
```

Open the rebuilt editor and compare the generated output for the primary ROM and aliases. Include the changed signal, expected behavior and test method in the pull request.

## Verify a community patch

Both patchers discover named game files. Check the game in **Patch existing configs** with a labeled INI. Review the proposed primary ID and each alias, check table variables and repeat with the patched INI. The second run should produce no changes. Fixtures must be synthetic. Keep cabinet exports and table files private.

With the sibling `kiki-gadget` checkout, run `node ../kiki-gadget/src/app/DofWindowTest.mjs` after the Studio tests. Full Windows Gadget builds bundle the same source and named records at configure time. Supply `KIKI_DOF_DIR` to CMake when the DOF checkout is outside the workspace. Without a checkout, the optional menu is omitted. Both site builds publish the reviewed named games in `dof-games.json`. Gadget can pick up new definitions from that file without a new app release. Keep the feed limited to game data. Test a changed definition against both an untouched managed row and a personal edit.

## How the data is used

The original numbered records use the Config Tool IDs. [order.json](database/order.json) determines the original INI order. New game files use `dof-game-1` and are appended in filename order. [records.js](dof-studio/records.js) validates game and wiring records and creates stable IDs for named games.

The original editor and generated INI sometimes used different expressions. Each entry in [outputs](database/outputs/) stores the source rule and its generated forms. The build uses these forms only while the source matches. Cabinet overrides and templates are applied in [engine.js](dof-studio/engine.js). Toy 65 supplies table variables. The original two comma-containing expressions in table 1806 are retained.

For a comparison with the original LedWiz export, run `node dof-studio/database-test.mjs --reference` after building. This checks the extracted INI, mapping XML and both shape files against the original hashes. The reference comparison covers the numbered baseline. The normal test run also checks named records and aliases.
