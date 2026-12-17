
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';

const DIST_DIR = resolve('dist');
const MANIFEST_PATH = resolve(DIST_DIR, '.vite/manifest.json');
const INITIAL_JS_BUDGET = 500_000;

const formatSize = (bytes) => `${(bytes / 1000).toFixed(2)} KB`;

function checkBundleSize() {
  const manifest = JSON.parse(
    readFileSync(MANIFEST_PATH, 'utf8')
  );

  const initialFiles = new Set();
  const visited = new Set();

  // Collect entry points and their static dependencies.
  function collectInitialFiles(key) {
    if (visited.has(key)) return;
    visited.add(key);

    const chunk = manifest[key];

    if (!chunk) {
      throw new Error(`Missing manifest entry: ${key}`);
    }

    initialFiles.add(chunk.file);

    for (const dependency of chunk.imports ?? []) {
      collectInitialFiles(dependency);
    }
  }

  const entries = Object.keys(manifest).filter(
    (key) => manifest[key].isEntry
  );

  if (entries.length === 0) {
    throw new Error('No entry points found in the build manifest.');
  }

  for (const entry of entries) {
    collectInitialFiles(entry);
  }

  const jsFiles = new Set();
  const cssFiles = new Set();

  // Collect all JavaScript and CSS assets.
  for (const chunk of Object.values(manifest)) {
    if (/\.(js|mjs)$/.test(chunk.file)) {
      jsFiles.add(chunk.file);
    }

    if (chunk.file.endsWith('.css')) {
      cssFiles.add(chunk.file);
    }

    for (const css of chunk.css ?? []) {
      cssFiles.add(css);
    }
  }

  const getSize = (file) =>
    statSync(resolve(DIST_DIR, file)).size;

  let initialJsSize = 0;
  let nonInitialJsSize = 0;
  let totalCssSize = 0;

  console.log('\n=== Frontend Performance Report ===\n');

  console.log('JavaScript assets:');

  for (const file of jsFiles) {
    const size = getSize(file);
    const isInitial = initialFiles.has(file);

    if (isInitial) {
      initialJsSize += size;
    } else {
      nonInitialJsSize += size;
    }

    console.log(
      `${isInitial ? '[Initial]' : '[Non-initial]'} ${file}: ${formatSize(size)}`
    );
  }

  console.log('\nCSS assets:');

  for (const file of cssFiles) {
    const size = getSize(file);
    totalCssSize += size;

    console.log(`${file}: ${formatSize(size)}`);
  }

  console.log('\n=== Bundle Summary ===');

  console.log(`Initial JavaScript: ${formatSize(initialJsSize)}`);
  console.log(`Non-initial JavaScript: ${formatSize(nonInitialJsSize)}`);
  console.log(`Total CSS: ${formatSize(totalCssSize)}`);
  console.log(`Performance budget: ${formatSize(INITIAL_JS_BUDGET)}`);

  if (initialJsSize > INITIAL_JS_BUDGET) {
    console.error('\nFAIL: Initial JavaScript exceeds the performance budget.');

    console.error(
      `Exceeded by: ${formatSize(initialJsSize - INITIAL_JS_BUDGET)}`
    );

    process.exitCode = 1;
  } else {
    console.log('\nPASS: Initial JavaScript is within the performance budget.');

    console.log(
      `Remaining budget: ${formatSize(INITIAL_JS_BUDGET - initialJsSize)}`
    );
  }
}

try {
  checkBundleSize();
} catch (error) {
  console.error('\nBundle size check failed:', error.message);
  console.error('Ensure a production build has been generated.');
  process.exitCode = 1;
}
