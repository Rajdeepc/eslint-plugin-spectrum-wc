# Firefly integration validation

The plugin runs with Firefly's ESLint 10 and TypeScript/Lit tooling, but the trial identified gaps in nested-component detection. This document records the results for plugin revision `4659f439c4b8f670a41f84a25e969cfc2948dedc` (`0.4.0`). It does not claim that the full application lint pipeline, build, or runtime accessibility checks passed.

## Environment and scope

The isolated trial used ESLint `10.2.0`, `@typescript-eslint/parser` `8.58.1`, `@typescript/typescript6` `6.0.2`, pnpm `10.33.0`, and Node `24.22.1`. The lint and parser versions matched the consumer application's lockfile.

The scan covered 2,973 shared-element TypeScript files, including component, story, and test files. CSS modules, SVG modules, and declaration files were excluded. Inline ESLint configuration was disabled to isolate this plugin's diagnostics from unrelated legacy rule names. The consumer's full ESLint/Oxlint configuration was not loaded.

The plugin emitted 102 warnings in 65 files, with no errors or fatal parse errors. These are reported warnings, not 102 independently confirmed application defects.

| Rule | Warnings |
| --- | --- |
| `swc/accessible-component` | 23 |
| `swc/no-deprecated` | 14 |
| `swc/required-attributes` | 21 |
| `swc/valid-attribute-values` | 30 |
| `swc/valid-slot-names` | 7 |
| `swc/valid-slot-children` | 7 |

## Behavioral probes

Seven of nine probes passed. All six rules detected invalid top-level Lit usage and cleared the corresponding corrected usage. Removing accessible naming from a real consumer picker template in memory produced an accessibility warning; restoring the original template cleared it. Application source was not modified or executed.

Two desired-behavior probes failed:

```js
html`<sp-dialog-wrapper headline="Options">
  <sp-picker></sp-picker>
</sp-dialog-wrapper>`;
```

Expected: `swc/accessible-component` reports the missing picker name. Actual: no accessibility warning.

```js
html`<sp-dialog-wrapper headline="Options">
  <sp-button variant="cta">Save</sp-button>
</sp-dialog-wrapper>`;
```

Expected: `swc/no-deprecated` reports the deprecated button variant. Actual: no deprecation warning.

The Lit adapter places nested Spectrum elements in their parent's `children`, while the accessibility and deprecation rules iterate only the returned top-level elements. These examples use public Spectrum markup, not internal consumer source.

The Node test runner reported **10 tests / 7 passed / 3 failed**: the two failed probes also cause the containing parent test to be counted as failed. The plugin was not patched as part of this documentation change.

## Recording and privacy

The PR description includes a 10-second recording of the actual Node test output. Internal application source, local paths, and checkout metadata were cropped out before upload. The failing results remain visible.

The recording demonstrates isolated plugin validation, not a browser-runtime accessibility audit. Raw internal source, private file-level diagnostics, and the unredacted recording are not included in this repository.
