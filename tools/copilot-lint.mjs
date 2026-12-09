#!/usr/bin/env node
/**
 * Copyright 2026 Adobe. All rights reserved.
 * Licensed under the Apache License, Version 2.0.
 */
import { readFile } from 'node:fs/promises';
import { createReview, checkReview, verifyReview } from '../dist/copilot.js';

const [command, file, index, ...extra] = process.argv.slice(2);
try {
  if (!file || extra.length || (command !== 'capture' && index !== undefined)) {
    throw new Error('Usage: swc-copilot capture <source-file> [zero-based-finding-index] | check <report.json> | verify <report.json>');
  }
  let result;
  if (command === 'capture') {
    if (index !== undefined && !/^(0|[1-9]\d*)$/.test(index)) {
      throw new Error('Finding index must be a non-negative integer.');
    }
    result = await createReview(file, index === undefined ? 0 : Number(index));
  } else if (command === 'check' || command === 'verify') {
    const report = JSON.parse(await readFile(file, 'utf8'));
    result = command === 'check' ? await checkReview(report) : await verifyReview(report);
  } else {
    throw new Error(`Unknown command: ${command}`);
  }
  process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
} catch (error) {
  process.stderr.write(`swc-copilot: ${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
}
