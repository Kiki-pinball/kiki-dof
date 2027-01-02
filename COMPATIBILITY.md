# DOF Config Tool compatibility

**27 December 2026** · Config Tool V3.1, data r5606 · Kiki DOF local editor `c125415`

**84 checks** · 32 verified · 25 partial · 22 missing · 5 unknown

- **Migration** — 15 of 17 test cases reproduced every file immediately. The remaining two matched after enabling imported templates. The original tool also imports templates inactive.
- **Compatibility** — Matching the files did not prove every setting matched. See T04 for a difference when restoring a template option.
- **Continuity** — The [original version service](https://configtool.vpuniverse.com/api.php?query=version) returned 5613. Kiki contains 5606. Automatic downloads and public approvals are missing.

**Update, January 1, 2027.** P10 now supports RGB and MX combinations in the editor and generator. Tests cover adjacent ports, overlap, no-feedback output, per-effect brightness and split channels. The December comparison and counts below describe the earlier version. G11 now supports per-game variables on numbered and community games, including alias rows. The editor also saves custom cabinet variables and recovers consistent values from INIs. The reference hash check uses the original numbered snapshot. Physical matrix output and original third-party combo exports still need cabinet verification.

## Read one area

**Verified** means the stated check passed against a capture or a local test. **Partial** means the workflow has limits or a different result. **Missing** means no equivalent was found in this checkout. **Unknown** means the available evidence cannot settle the comparison.

The checks have different scope and importance. Counts describe coverage and carry no weighting. This compares the local editor with the original service. It does not assess the deployed Kiki preview, play VPX tables or test physical devices.

<details>
<summary><strong>Cabinets and migration</strong> · 15 checks</summary>

| ID | Task | Result | Evidence or remaining work | Basis |
| --- | --- | --- | --- | --- |
| C01 | Multiple cabinets | Partial | One active cabinet per browser storage location. Separate project files can be reopened, with no cabinet list. | [FAQ] |
| C02 | Save and reopen a complete Kiki project | Verified | A saved local project restored the tested wiring, overrides, variables, combo and template. | [DOM] |
| C03 | Import an original cabinet JSON with its ZIP | Verified | 17 synthetic exports loaded with their paired ZIPs. Active template behavior is covered separately in T02–T05. | [Replay] |
| C04 | Duplicate or export in the original cabinet format | Partial | Kiki projects can be copied. There is no native Config Tool cabinet export for a return trip. | [FAQ] |
| C05 | Transfer a cabinet to another user | Missing | No account transfer or acceptance workflow. Sharing a wiring profile transfers fewer settings. | [FAQ] |
| C06 | Import one controller's port assignments | Verified | Loaded the native LedWiz and WS2811 device files with 15 and 32 assignments respectively. | [Replay] |
| C07 | Export one controller's port assignments | Partial | Wiring profiles include standard toys across wired devices. There is no single-device export in the original format. | [FAQ] |
| C08 | Recover wiring from a labeled ZIP or INI alone | Partial | The matrix ZIP yielded 17 devices and three unresolved assignments. Labels cannot reconstruct combos, private rules or templates. | [Replay] |
| C09 | Import a single private table configuration | Verified | The ACDC export recovered all four changes. Both ROM rows matched the private reference files. | [Replay] |
| C10 | Import all modified tables | Partial | The captured array with one modified game worked. Keyed bulk entries have no matching adapter. Multiple games and private-only tables need fixtures. | [Import] |
| C11 | Migrate an intentional blank override | Unknown | Individual records with a public field and empty user value are skipped. Test a real export where a user silenced an existing rule. | [Import] |
| C12 | Export one table for another Config Tool user | Partial | The editor exports Kiki JSON. A numbered game export includes only the selected edit. It cannot be reimported through the native table importer. | [Import] |
| C13 | Export all configurations including private games | Missing | Saving the whole Kiki project is available. There is no bulk Config Tool table export. | [Notes] |
| C14 | Import templates separately from cabinet data | Verified | Both captured template orders imported with three entries each. A cabinet export alone did not include them. | [Replay] |
| C15 | Review a conflicting cabinet and INI pair | Partial | The importer compares port labels, warns and keeps the JSON. It does not compare generated expressions. | [Import] |

</details>

<details>
<summary><strong>Controllers and ports</strong> · 10 checks</summary>

| ID | Task | Result | Evidence or remaining work | Basis |
| --- | --- | --- | --- | --- |
| P01 | Controller catalog and port capacities | Verified | All 17 captured device IDs across 15 families match the reference catalog, including capacities up to 512. | [Data] |
| P02 | Additional instances of the same controller | Partial | Two LedWiz and two WS2811 instances worked. Other families have one captured ID each. Further instance numbering needs evidence. | [Ports] |
| P03 | Toy catalog and output types | Verified | All 101 fields match. There are 100 assignable toys and one table-variable field. The all-device fixture exercised all 100. | [Data] |
| P04 | Sparse layouts and high-numbered ports | Verified | The sparse LedWiz case retained gaps through port 32. The matrix case preserved 148 assignments across 17 devices. | [Replay] |
| P05 | Add and change port assignments | Verified | The editor test created a blank cabinet, added a controller and assigned RGB and mono toys. | [DOM] |
| P06 | RGB port width and overlap detection | Verified | A three-port assignment at the last port is blocked. Overlapping profile assignments fail validation. | [DOM] |
| P07 | Search and filter controller outputs | Partial | Port and toy search, assigned and available filters and pagination exist. Original filter behavior was not exhaustively compared. | [Ports] |
| P08 | Name and use a mono combination | Verified | A two-button combination survived generation. The editor also created a two-toy combination. | [Replay] |
| P09 | Edit, rename and remove combinations | Partial | The editor supports changes and blocks deleting an assigned combo. Check ten-member combos, ordering after edits and duplicate handling. | [Ports] |
| P10 | RGB combinations | Missing | The original release notes describe importing RGB combos. Kiki validation rejected a combo containing two RGB toys. | [Notes] |

</details>

<details>
<summary><strong>Games and rules</strong> · 15 checks</summary>

| ID | Task | Result | Evidence or remaining work | Basis |
| --- | --- | --- | --- | --- |
| G01 | Game definitions and IDs | Verified | All 1,612 r5606 table records match the capture, including 14 with empty rule sets. | [Data] |
| G02 | Original rule values | Verified | All 162,812 fields compared after omitting empty strings. Of 48,709 stored strings, one contains only a space. It is preserved at table 1396, toy 83. | [Data] |
| G03 | Primary ROMs and aliases | Verified | The 1,612 primary names and 182 aliases matched the crosswalk. The reference test checks order and identical alias output. | [Data] |
| G04 | Find a game by title, ROM or alias | Verified | The editor located ACDC through acd_168. Filtering uses the same text search for title and ROM. | [DOM] |
| G05 | Advanced table filters and sorting | Partial | Alphabetic listing and All or Modified filters exist. No MX-specific or equivalent full set of filters. | [Notes] |
| G06 | Show only toys used in this cabinet | Missing | The game editor lists every toy, including unwired toys. Port filtering is separate. | [FAQ] |
| G07 | Save a personal rule without changing shared data | Verified | A saved personal change remained local. Exporting a different rule excluded it. The private case preserved the four intended edits. | [DOM] |
| G08 | Restore defaults | Partial | Restore works at the selected toy level in code. There is no dedicated whole-table or revert-all action. | [Notes] |
| G09 | Pick colors in the rule editor | Missing | Color names can be typed. No click-to-insert palette in this editor. | [Notes] |
| G10 | Warn about expressions without a trigger | Missing | Saving Aqua_marine Blink as an RGB rule succeeded without a validation warning. The original documents a warning because later outputs can shift. | [Probe] |
| G11 | Table-specific variables | Partial | The original variable section matched. At capture time only numbered tables supported overrides. See the update above for current behavior. | [Engine] |
| G12 | Create a private game with aliases | Verified | A new game, its alias, a rule and its XML mapping appeared in local output. Public approval is separate. | [DOM] |
| G13 | Validate ROMs and aliases | Partial | Duplicate ROMs are rejected and br_l4 was accepted alongside br. Kiki restricts new names and alias counts. Full equivalence is unverified. | [Notes] |
| G14 | Lock, unlock and delete private proposals | Missing | There is no proposal management screen or delete action for an added game. | [Notes] |
| G15 | Share game configurations | Partial | Individual JSON can be reviewed and shared manually. There are no hosted sharing links or recipient controls. | [Notes] |

</details>

<details>
<summary><strong>Templates and variable settings</strong> · 14 checks</summary>

| ID | Task | Result | Evidence or remaining work | Basis |
| --- | --- | --- | --- | --- |
| T01 | Create, reorder and scope templates | Partial | The editor offers global and per-game scope, ordering and conditions. Only per-game chains have paired output evidence. | [Templates] |
| T02 | Start imported templates inactive | Verified | All imported templates started inactive, as the original guide specifies. They must be enabled to reproduce an active setup. | [Replay] |
| T03 | Resolve ordered template dependencies | Verified | After activating the imports, both chain and reversed matched. Custom Output 4 changed from S15 133/S16 to S16 when order changed. | [Replay] |
| T04 | Require every referenced toy | Partial | The export omits this switch. Recreating the original checked state for chain produced 0 for ACDC Custom Output 5. The captured output was S15 133. | [Probe] |
| T05 | Apply only to empty targets | Unknown | Both captured chains used empty targets. Test a populated target with the switch both on and off. | [Templates] |
| T06 | Export selected templates | Missing | Templates travel in a full project. There is no selected-template export compatible with the original. | [Templates] |
| T07 | Set shaker and fan limits | Verified | The motor-range fixture matched with shaker 12–24 and fan 8–42. | [Replay] |
| T08 | Target and drop-target duration and intensity | Verified | The zero and boundary settings in target-zero matched across the INIs. | [Replay] |
| T09 | Knocker duration | Verified | The durations files matched, including the 80 ms knocker setting. | [Replay] |
| T10 | Bell and chime duration | Unknown | Both settings are saved. The grouped fixture cannot isolate either effect and the engine has no dedicated conversion for them. | [Engine] |
| T11 | PWM flashers | Unknown | The on and off reference outputs were identical in this setup. A setting that changes a reference file is needed. | [Replay] |
| T12 | Remove front-button fade | Verified | The fade fixture matched including button expressions. Arbitrary user expressions remain outside this comparison. | [Replay] |
| T13 | Flasher, strip, strobe and MX brightness | Verified | The brightness fixture matched with separate values for each channel group. | [Replay] |
| T14 | Flasher and contactor layout preferences | Partial | The imported flashers and contactors fields persist. No matching editor controls or isolated output comparisons were found. | [Ports] |

</details>

<details>
<summary><strong>MX and front ends</strong> · 8 checks</summary>

| ID | Task | Result | Evidence or remaining work | Basis |
| --- | --- | --- | --- | --- |
| M01 | Addressable LED variable settings | Verified | The matrix export with 57 MX settings produced identical files. This checks the settings used in that export. | [Replay] |
| M02 | Game-specific MX expressions | Partial | Existing expressions are retained and editable as text. Newly written matrix effects have no independent reference suite. | [Engine] |
| M03 | Browse or download GIF and PNG effects | Missing | The original offers a separate image collection. The two DirectOutputShapes files do not replace it. | [Home] |
| M04 | Install an MX effect for one game | Missing | There is no one-click effect installer. | [Notes] |
| M05 | Apply MX effects across all games | Missing | No bulk action for the MX library. General templates are a different workflow. | [Notes] |
| M06 | Manage the shared MX library | Missing | The original documents an administration panel. Kiki has no corresponding library management workflow. | [Notes] |
| M07 | PinballX and PinballY generated rows | Verified | The captured front-end rows are included in the exact INI comparisons. Kiki uses stored expansions for unchanged rules. | [Replay] |
| M08 | Recalculate front-end colors after edits | Partial | Stored expansions depend on the original rule. The engine does not recompute the full @allrgb@ mapping after table color edits. | [Engine] |

</details>

<details>
<summary><strong>Files and automatic updates</strong> · 11 checks</summary>

| ID | Task | Result | Evidence or remaining work | Basis |
| --- | --- | --- | --- | --- |
| F01 | Generate a cabinet ZIP | Verified | All 571 extracted files matched once the two template sets were active. ZIP compression and timestamps are excluded. | [Replay] |
| F02 | Controller-specific filenames and normal-only mode | Verified | The normal-only case produced 17 INIs and three supporting files with matching names and contents. | [Replay] |
| F03 | No-feedback variants | Verified | The matrix case matched 17 ordinary and 17 no-feedback INIs. Check additional user-defined mute combinations separately. | [Replay] |
| F04 | Split RGB expressions | Verified | Both @rgbsimple@ and @rgbsplit@ matched for the ACDC override and alias in normal and no-feedback files. | [Replay] |
| F05 | Game mapping and shape files | Verified | The mapping XML, shape XML and shape PNG matched all 17 reference sets. | [Replay] |
| F06 | Current database revision | Partial | The editor reports r5606. The public version endpoint returned 5613 on December 27. The intervening records have not been compared. | [API] |
| F07 | Machine-readable version check | Missing | The generator writes a revision to the INI. There is no hosted version endpoint in the repository. | [FAQ] |
| F08 | Cabinet-specific configuration download API | Missing | Downloads require the local editor. There is no cabinet-key endpoint for existing clients. | [FAQ] |
| F09 | Issue or regenerate a cabinet token | Missing | There is no cabinet token lifecycle. | [FAQ] |
| F10 | Unattended refresh with the existing pull utility | Missing | The original utility depends on a remote service. No compatible Kiki endpoint or tested migration path exists. | [Home] |
| F11 | Track the last generation per cabinet | Missing | There is no generation timestamp in a cabinet list. | [Notes] |

</details>

<details>
<summary><strong>Public review and history</strong> · 11 checks</summary>

| ID | Task | Result | Evidence or remaining work | Basis |
| --- | --- | --- | --- | --- |
| R01 | Propose a new shared game | Partial | A contributor can prepare JSON and a Git change. There is no submit action or visible queue in the editor. | [Contribute] |
| R02 | Submit an edit to an existing public game | Partial | A contributor can export one selected rule in its table file. The site cannot submit it for consideration. | [Contribute] |
| R03 | Approve a proposed table | Missing | The original documents an administrator approval action. No equivalent action or published review setup was found. | [Notes] |
| R04 | Lock a table against submissions | Missing | The original supports restricting new submissions for a game. Kiki has no equivalent state. | [Notes] |
| R05 | Lock submitted configurations | Missing | The original documents submission locks. The editor does not track submitted revisions. | [Notes] |
| R06 | Review criteria, rejection and appeals | Unknown | Public history shows approvals. It does not establish reviewer eligibility, required tests, rejection handling or appeals. | [Notes] |
| R07 | Search past decisions and contributor credit | Verified | All 5,589 captured entries match. Search and history download passed the editor test. | [DOM] |
| R08 | Link history to tables and users | Partial | Search covers game, submitter, reviewer and comment. Rows do not open linked tables or user profiles. | [Notes] |
| R09 | Record new approvals and distribute updates | Missing | The bundled history is static. No process connects an accepted edit to a new public database version and client updates. | [Contribute] |
| R10 | User accounts and private workspaces | Partial | The connected build uses IC sessions and private project revisions. Tested with simulated accounts only. The standalone build uses local storage. | [Home] |
| R11 | Support and feedback form | Missing | The original site offers a feedback form. The local app links to the repository. | [Home] |

</details>

## Evidence

<details>
<summary><strong>Original tool and local source</strong></summary>

- [Home] describes personal edits, submissions, downloads and the pull utility. [FAQ] lists cabinet, device, template and API workflows. [Notes] covers feature changes through 1.1.12, including the temporary relaxation of underscore-prefix checks. [API] reports a data revision, separate from the application release number.
- [Import] parses the original formats. [Ports] covers the editor's import review, controllers, variables, overrides, combinations and templates. [Engine] resolves expressions and writes INIs. [Templates] refers to the original template guide and form captured with r5606.
- [Contribute] documents the file-based workflow. See the [record validator](dof-studio/records.js), [contribution editor](dof-studio/library.inc) and [source and history viewer](dof-studio/inspect.inc).
- [Data] compares the [table records](database/tables/), [history](database/history.json), [ROM order](database/order.json) and [controller and toy catalog](database/catalog.json) to the archived public records, crosswalk and catalog. The original matrix image collection is distinct from the generator's shape files.
- The audit used the available public documentation and original exports. It did not access a live administrator account. A missing Kiki feature does not imply it must be implemented in the same way.

</details>

<details>
<summary><strong>Replay method and test limits</strong></summary>

[DOM] covers [editor checks](dof-studio/test.cjs) and the [project and ZIP round trip](dof-studio/migration.cjs). Run from the repository root with Node 22 or newer.

```sh
npm ci --prefix dof-studio --ignore-scripts --no-audit
npm test --prefix dof-studio
node dof-studio/database-test.mjs --reference
```

The repository reference test checks four LedWiz files. The 17-case replay used a separate local set of synthetic exports from 25–26 December. Those exports are not included in the repository. The replay used the same editor logic in jsdom, without a desktop browser or connected cabinet.

<a id="replay"></a>

1. Import each cabinet JSON together with its original ZIP. Include the modified-table export for private, chain and reversed. Include the corresponding templates for chain and reversed.
2. Accept the import, generate a new ZIP and compare filenames and SHA-256 values for each extracted file. Ignore timestamps and compression.
3. The first pass matched 567 of 571 files. Only controller 51's normal and no-feedback INIs differed in the two template cases. Activating the three templates in each case restored matching output. The editor rerun with the single-table export also matched the original files.
4. The final count was 520 INIs and 51 support files across 17 runs. It includes repeats. The tests used the same revision, a synthetic cabinet and controlled variations. They do not prove compatibility with newer data or arbitrary combinations.

| Cases | Files per case | What changed |
| --- | ---: | --- |
| ledwiz | 4 | Sparse single controller |
| all, custom | 33 | All assignable toy IDs, then changed settings |
| matrix, repeat, restored | 37 | Multiple devices, repeat and restoration |
| normal-only | 20 | No muted variants |
| pwm-off, motor-range, target-zero, brightness, durations, fade | 37 | Cabinet variables |
| private, chain, reversed, clean | 37 | ACDC edits, template dependency order and removal |

<a id="probe"></a>

**Additional checks**

- T04 — The original template form showed “require all” enabled for Custom Output 5 in chain. The native export omitted this flag. With the flag absent, the regenerated expression matched `S15 133`. Restoring the checked state manually in the engine yielded `0` because Custom Output 6 was empty. Test this option in isolation before claiming equivalence.
- G10 — In a disposable project, enter `Aqua_marine Blink` for ACDC toy 25. Saving succeeded and engine validation reported no errors. The original [Notes] document a missing-trigger warning in 1.1.10.
- P10 — A synthetic combination of RGB toys 25 and 26 failed engine validation. Only mono combinations are accepted.
- G13 — The validator accepted `br_l4` while `br` existed. The duplicate test checks exact conflicts separately.

</details>

[Home]: https://configtool.vpuniverse.com/app/home
[FAQ]: https://configtool.vpuniverse.com/app/faq
[Notes]: https://configtool.vpuniverse.com/app/releases
[API]: https://configtool.vpuniverse.com/api.php?query=version
[Templates]: https://configtool.vpuniverse.com/app/config-templates
[DOM]: dof-studio/test.cjs
[Engine]: dof-studio/engine.js
[Import]: dof-studio/import-core.js
[Ports]: dof-studio/app.js
[Data]: dof-studio/database-test.mjs
[Contribute]: CONTRIBUTING.md
[Probe]: #probe
[Replay]: #replay
