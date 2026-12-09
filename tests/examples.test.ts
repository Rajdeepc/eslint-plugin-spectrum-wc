/**
 * Copyright 2026 Adobe. All rights reserved.
 * Licensed under the Apache License, Version 2.0.
 */

import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const preview = resolve('examples/copilot-review/preview.mjs');
const directory = resolve('examples/copilot-review');

describe('public StackBlitz examples', () => {
  it.each([
    ['picker.js', ['swc/accessible-component']],
    ['button.js', ['swc/no-deprecated', 'swc/valid-attribute-values']],
    ['combined.js', ['swc/accessible-component', 'swc/no-deprecated', 'swc/valid-attribute-values']],
  ])('captures real diagnostics for %s without modifying source', (file, expectedRules) => {
    const sourcePath = resolve(directory, file);
    const before = readFileSync(sourcePath, 'utf8');
    const output = execFileSync(process.execPath, [
      resolve('tools/copilot-lint.mjs'), 'capture', file, '0',
    ], { cwd: directory, encoding: 'utf8' });
    const report = JSON.parse(output);
    expect(report.diagnostics.map(({ ruleId }: { ruleId: string }) => ruleId).sort())
      .toEqual([...expectedRules].sort());
    expect(report.source).toBe(before);
    expect(readFileSync(sourcePath, 'utf8')).toBe(before);
  });

  it('starts all examples and individual selectors without writing fixtures', () => {
    const output = execFileSync(process.execPath, [preview], { encoding: 'utf8' });
    expect(output).toContain('picker.js: 1 diagnostic(s)');
    expect(output).toContain('button.js: 2 diagnostic(s)');
    expect(output).toContain('combined.js: 3 diagnostic(s)');
    expect(output).toContain('Stop for explicit approval');
    const selected = execFileSync(process.execPath, [preview, 'picker.js'], { encoding: 'utf8' });
    expect(selected).toContain('picker.js: 1 diagnostic(s)');
    expect(selected).not.toContain('button.js:');
    const invalid = spawnSync(process.execPath, [preview, '../private.js'], { encoding: 'utf8' });
    expect(invalid.status).not.toBe(0);
    expect(invalid.stderr).toContain('Choose one example');
  });
});
