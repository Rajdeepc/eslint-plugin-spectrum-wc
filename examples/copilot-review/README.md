# Public Copilot lint examples

These are **terminal-based StackBlitz examples**, not a rendered component demo,
a built-in Copilot chat or a browser AI sandbox. They run the real plugin and
review CLI from this GitHub branch. No unpublished npm beta is needed: the full
repository is imported, dependencies installed and TypeScript compiled.

| Example | Open in StackBlitz | Initial diagnostics |
| --- | --- | --- |
| Accessible picker name | [Open picker](https://stackblitz.com/fork/github/Rajdeepc/eslint-plugin-spectrum-wc/tree/rajdeepc-adobe-ai-assisted-lint-fixes?startScript=example:picker&file=examples/copilot-review/README.md,examples/copilot-review/picker.js) | 1 accessibility warning |
| Deprecated button variant | [Open button](https://stackblitz.com/fork/github/Rajdeepc/eslint-plugin-spectrum-wc/tree/rajdeepc-adobe-ai-assisted-lint-fixes?startScript=example:button&file=examples/copilot-review/README.md,examples/copilot-review/button.js) | 2 warnings: deprecated and invalid `cta` |
| Combined workflow | [Open combined](https://stackblitz.com/fork/github/Rajdeepc/eslint-plugin-spectrum-wc/tree/rajdeepc-adobe-ai-assisted-lint-fixes?startScript=example:combined&file=examples/copilot-review/README.md,examples/copilot-review/combined.js) | 3 warnings |

Use the StackBlitz **terminal**, not the preview pane. First launch may take time
to install dependencies. If startup does not run automatically, run
`npm run example:copilot` from the repository root. WebContainers require a
supported browser and may require cross-site isolation/storage permissions.
These are GitHub-import links, not separately hosted or pre-saved projects.

Only public illustrative fixtures belong here. Opening these links sends this
public repository to StackBlitz; **never paste internal Firefly source, private
diagnostics or credentials into StackBlitz or its AI features**.

## Run locally

From the repository root:

```sh
npm ci
npm run example:copilot
# Or select one:
npm run example:picker
npm run example:button
npm run example:combined
```

The startup command only prints genuine diagnostics and descriptor candidates.
It never changes source or approves a proposal. Files are parsed, not executed:
the `html` tag is intentionally illustrative and needs no Lit runtime.

## Capture -> explain -> propose -> approve -> verify

After startup has built the plugin, use the same commands in a local or
StackBlitz terminal:

```sh
cd examples/copilot-review
node ../../tools/copilot-lint.mjs capture combined.js 0 > combined.review.json
```

Read `combined.review.json` and use the
[reusable Copilot prompt](../../docs/copilot-workflow.md#reusable-copilot-prompt)
in a separate interactive Copilot session. Replace its commands with the local
CLI paths shown here and its report path with `combined.review.json`.
StackBlitz does not automatically connect to your Copilot conversation.

The actual warnings explain that the picker requires an accessible name and
`cta` is deprecated and invalid. An **illustrative proposal, not an applied or
approved fix**, is:

```diff
-const view = html`<sp-picker></sp-picker>
-<sp-button variant="cta">Save</sp-button>`;
+const view = html`<sp-picker label="Options"></sp-picker>
+<sp-button variant="accent">Save</sp-button>`;
```

For `picker.js` or `button.js`, propose only the corresponding line change.
The developer must confirm naming and styling intent and **approve the exact
diff in the Copilot chat**. A previous task or this example is not approval.
Declining approval means stop without editing, including in these examples.

Only after explicit approval:

```sh
node ../../tools/copilot-lint.mjs check combined.review.json
# If check succeeds, the developer/agent applies only the approved edit.
node ../../tools/copilot-lint.mjs verify combined.review.json
```

`check` must run before editing. A stale report requires recapture and renewed
approval. `verify` on unchanged source exits 1; it never claims a fix. After
approved edits it requires changed source and zero diagnostics. Fixing only the
picker leaves two warnings and verification fails. Do not edit the report or
disable rules to force a pass.

The approval gate is a documented agent/developer protocol, not a mechanical
control, and there is no apply command. Static lint does not prove runtime
accessibility; known nested Lit traversal gaps are unchanged.
