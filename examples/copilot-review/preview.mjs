/**
 * Copyright 2026 Adobe. All rights reserved.
 * Licensed under the Apache License, Version 2.0.
 */

import { fileURLToPath } from 'node:url';
import { createReview } from '../../dist/copilot.js';

const examples = ['picker.js', 'button.js', 'combined.js'];
const requested = process.argv.slice(2);
if (requested.length > 1 || requested.some((file) => !examples.includes(file))) {
  throw new Error(`Choose one example: ${examples.join(', ')}`);
}

process.chdir(fileURLToPath(new URL('.', import.meta.url)));
console.log('Public Spectrum lint examples: actual local ESLint results.');
console.log('No source edits, automatic fixes, model calls or generated AI responses.\n');
for (const file of requested.length ? requested : examples) {
  const report = await createReview(file);
  console.log(`${file}: ${report.diagnostics.length} diagnostic(s)`);
  for (const message of report.diagnostics) {
    console.log(`  ${message.ruleId}: ${message.message}`);
  }
  console.log(`  Descriptor candidates: ${Object.keys(report.context.descriptorCandidates).join(', ')}\n`);
}
console.log('Read examples/copilot-review/README.md for capture, approval and verification.');
console.log('Copilot runs separately. Stop for explicit approval before editing a fixture.');
