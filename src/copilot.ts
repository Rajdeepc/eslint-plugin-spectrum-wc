/**
 * Copyright 2026 Adobe. All rights reserved.
 * Licensed under the Apache License, Version 2.0.
 */

import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { ESLint } from 'eslint';
import type { Linter } from 'eslint';
import { rules } from './index.js';
import { componentDescriptors } from './descriptors/components.js';
import { pascalToKebab } from './adapters/utils.js';

type RuleName = keyof typeof rules;

export interface ReviewSnapshot {
  schemaVersion: 1;
  cwd: string;
  filePath: string;
  source: string;
  sourceHash: string;
  contextHash: string;
  diagnostics: Linter.LintMessage[];
}

export interface ReviewReport extends ReviewSnapshot {
  selectedIndex: number;
  context: {
    ruleId: string;
    description: string;
    url?: string;
    messages: Record<string, string>;
    descriptorCandidates: typeof componentDescriptors;
  };
}

function hash(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

// Include executable config identity without executing its functions. Cycles occur
// in plugin configs; traversal order is stable because object keys are sorted.
function fingerprint(value: unknown): string {
  const seen = new Map<object, number>();
  return hash(JSON.stringify(value, (_key, item: unknown) => {
    if (typeof item === 'function') return { functionSource: item.toString() };
    if (typeof item === 'bigint') return { bigint: String(item) };
    if (item instanceof RegExp) return { regexp: String(item) };
    if (item && typeof item === 'object') {
      const previous = seen.get(item);
      if (previous !== undefined) return { reference: previous };
      seen.set(item, seen.size);
      if (!Array.isArray(item)) {
        return Object.fromEntries(
          Object.keys(item).sort().map((key) => [key, Reflect.get(item, key)])
        );
      }
    }
    return item;
  }));
}

function engine(): ESLint {
  if (Number(ESLint.version.split('.')[0]) < 9) {
    throw new Error('The Copilot bridge requires ESLint 9+ with flat configuration.');
  }
  // Inline disable comments must not turn a proposed fix into a clean result.
  return new ESLint({ fix: false, cache: false, allowInlineConfig: false });
}

async function snapshot(file: string, baselineSource?: string): Promise<ReviewSnapshot> {
  if (typeof file !== 'string' || !file.trim()) {
    throw new Error('Provide one source file path.');
  }
  const filePath = resolve(file);
  const eslint = engine();
  if (await eslint.isPathIgnored(filePath)) {
    throw new Error(`File is ignored or has no matching ESLint configuration: ${filePath}`);
  }
  const config: unknown = await eslint.calculateConfigForFile(filePath);
  if (!config) throw new Error(`No ESLint configuration for ${filePath}`);
  const diskSource = await readFile(filePath, 'utf8');
  const source = baselineSource ?? diskSource;
  const results = await eslint.lintText(source, { filePath, warnIgnored: true });
  const result = results[0];
  if (results.length !== 1 || !result || result.fatalErrorCount) {
    throw new Error(`Lint could not analyze the file: ${JSON.stringify(result?.messages)}`);
  }
  if (await readFile(filePath, 'utf8') !== diskSource) {
    throw new Error('Source changed during lint. Capture a fresh report.');
  }
  return {
    schemaVersion: 1,
    cwd: process.cwd(),
    filePath,
    source,
    sourceHash: hash(source),
    contextHash: fingerprint({ config, rules, componentDescriptors, eslintVersion: ESLint.version }),
    diagnostics: result.messages,
  };
}

/** Run actual ESLint with the consumer's local configuration; never apply fixes. */
export async function createReview(file: string, selectedIndex = 0): Promise<ReviewReport> {
  if (!Number.isSafeInteger(selectedIndex) || selectedIndex < 0) {
    throw new Error('Finding index must be a non-negative integer.');
  }
  return reviewContext(await snapshot(file), selectedIndex);
}

function reviewContext(current: ReviewSnapshot, selectedIndex: number): ReviewReport {
  const selected = current.diagnostics[selectedIndex];
  const ruleId = selected?.ruleId;
  const name = ruleId?.startsWith('swc/') ? ruleId.slice(4) : '';
  if (!ruleId || !Object.hasOwn(rules, name)) {
    throw new Error('Select an existing swc/* diagnostic by its zero-based index.');
  }
  const meta = rules[name as RuleName].meta;
  if (!meta?.docs?.description || !meta.messages) {
    throw new Error(`Missing installed rule metadata for ${ruleId}.`);
  }
  const tags = new Set(
    Array.from(current.source.matchAll(/<\/?([A-Za-z][\w.-]*)/g), (match) =>
      pascalToKebab(match[1])
    )
  );
  return {
    ...current,
    selectedIndex,
    context: {
      ruleId,
      description: meta.docs.description,
      url: meta.docs.url,
      messages: { ...meta.messages },
      descriptorCandidates: structuredClone(Object.fromEntries(
        Object.entries(componentDescriptors).filter(([tag]) => tags.has(tag))
      )),
    },
  };
}

function validateReport(value: unknown): asserts value is ReviewReport {
  if (!value || typeof value !== 'object') throw new Error('Invalid review report.');
  const report = value as Partial<ReviewReport>;
  const selectedIndex = report.selectedIndex;
  if (report.schemaVersion !== 1 ||
      typeof report.filePath !== 'string' || !report.filePath.trim() ||
      typeof report.cwd !== 'string' ||
      typeof report.source !== 'string' ||
      typeof report.contextHash !== 'string' || !/^[a-f0-9]{64}$/.test(report.contextHash) ||
      report.sourceHash !== hash(report.source) ||
      typeof selectedIndex !== 'number' || !Number.isSafeInteger(selectedIndex) || selectedIndex < 0 ||
      !Array.isArray(report.diagnostics) ||
      !report.diagnostics[selectedIndex] ||
      !report.context || typeof report.context !== 'object') {
    throw new Error('Invalid or modified review report. Capture a fresh report.');
  }
  if (report.cwd !== process.cwd()) {
    throw new Error('Run from the same working directory as capture.');
  }
}

/** Run immediately before applying the exact diff the developer approved. */
export async function checkReview(value: unknown): Promise<ReviewReport> {
  validateReport(value);
  const state = await snapshot(value.filePath);
  if (state.sourceHash !== value.sourceHash || state.contextHash !== value.contextHash) {
    throw new Error('Stale source or rule/config context. Capture and approve a new proposal.');
  }
  const current = reviewContext(state, value.selectedIndex);
  if (fingerprint(current) !== fingerprint(value)) {
    throw new Error('Stale source, diagnostics, or rule/config context. Capture and approve a new proposal.');
  }
  return current;
}
/** Re-lint after a separately approved edit. Any remaining warning is a failure. */
export async function verifyReview(value: unknown): Promise<ReviewSnapshot> {
  validateReport(value);
  const baselineState = await snapshot(value.filePath, value.source);
  if (baselineState.contextHash !== value.contextHash) {
    throw new Error('Rule/config context changed. Capture and approve a new proposal.');
  }
  const baseline = reviewContext(baselineState, value.selectedIndex);
  if (fingerprint(baseline) !== fingerprint(value)) {
    throw new Error('Review report or rule/config context changed. Capture and approve a new proposal.');
  }
  const current = await snapshot(value.filePath);
  if (current.contextHash !== value.contextHash) {
    throw new Error('Rule/config context changed. Capture and approve a new proposal.');
  }
  if (current.sourceHash === value.sourceHash) {
    throw new Error('Source is unchanged; no edited fix was verified.');
  }
  if (current.diagnostics.length) {
    throw new Error(`Verification failed; diagnostics remain: ${JSON.stringify(current.diagnostics)}`);
  }
  return current;
}
