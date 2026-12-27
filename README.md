# Kiki DOF

Edit DirectOutput rules, map cabinet ports and generate configuration files. The editor runs in a browser and keeps cabinet settings on the device.

## Run locally

Use Node.js 22 or newer. From the repository root, run `node dof-studio/build.mjs` and open `dist/index.html`. The same file runs offline or on a static web server. No package installation or account is needed to build it.

## Bring an existing setup

1. Keep a copy of your working configuration. Select **Import** and choose a cabinet JSON and its matching output ZIP together, a saved Studio project, or labeled INI files with their original names.
2. Check the controller numbers, assignments, combinations and warnings. INI headers alone cannot recover every setting or custom rule.
3. Use **Games** to search by title, ROM or alias. Pick a toy and open **Output and wiring** to see the generated expression. **Save rule** changes your cabinet. **Restore** removes that override.
4. **Save project** downloads your private working copy. **Generate ZIP** previews and downloads the output. Check wiring and limits before using it. The editor never installs files.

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

[Add a game or change a rule](CONTRIBUTING.md)
