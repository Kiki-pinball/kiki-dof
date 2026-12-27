# Contributing

## Change one rule

In **Games**, find the title or ROM and select a toy. Compare **Database rule** with **Local rule** and inspect **Output and wiring**. A blank rule disables the toy. Aliases share the same rules.

For a numbered game, open **Table JSON** and download the file. Replace the matching file in [database/tables](database/tables/). The download applies the selected rule to the original table. Other personal edits stay out of the file.

## Add a game

1. Select **Games → New game**. Enter the title, primary ROM or game ID and any aliases. Use a unique lowercase filename with letters, digits and internal hyphens.
2. Choose a toy and save a rule. For example, `L3 Blue` uses lamp 3 to control a blue light. Check the actual signal number for the table.
3. Open **Contribute → Review JSON** for the game. Save the file under [database/tables](database/tables/). See [the example game](examples/orbit-lab.json). For changes to an existing named game, keep its filename.

A wiring layout uses **Contribute → Create wiring profile** and [database/profiles](database/profiles/). A [profile](examples/bench-lights.json) contains controller IDs and port assignments. Keep personal projects, cabinet exports and generated files out of the change.

## Check the change

Run these commands from the repository root with Node.js 22 or newer.

```sh
node dof-studio/build.mjs --check
npm ci --prefix dof-studio --ignore-scripts --no-audit
npm test --prefix dof-studio
```

Open the rebuilt editor and compare the generated output for the primary ROM and aliases. Include the changed signal, expected behavior and test method in the pull request.

## How the data is used

The original numbered records use the Config Tool IDs. [order.json](database/order.json) determines the original INI order. New game files use `dof-game-1` and are appended in filename order. [records.js](dof-studio/records.js) validates game and wiring records and creates stable IDs for named games.

The original editor and generated INI sometimes used different expressions. Each entry in [outputs](database/outputs/) stores the source rule and its generated forms. The build uses these forms only while the source matches. Cabinet overrides and templates are applied in [engine.js](dof-studio/engine.js). Toy 65 supplies table variables. The original two comma-containing expressions in table 1806 are retained.

For a comparison with the original LedWiz export, run `node dof-studio/database-test.mjs --reference` after building. This checks the extracted INI, mapping XML and both shape files against the original hashes. Intentional changes to the database can change those hashes.
