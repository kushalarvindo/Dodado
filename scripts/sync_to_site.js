#!/usr/bin/env node
/**
 * Verified one-way static runtime sync from Dodado (A) to the portfolio embed directory (B).
 * Runs all verification suites first; aborts on any failure before touching target files.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const DEFAULT_TARGET = 'D:\\OPERATION GDG\\Kushal Website (Gamified)\\demos\\frostfocus';

const SUITES = [
  'scratch/verify_security.js',
  'scratch/verify_uiux.js',
  'scratch/verify_release.js',
  'scratch/verify_all.js',
  'scratch/benchmark.js',
];

// Matches scripts/build-site.py DEMO static asset list plus .gitignore.
const STATIC_FILES = [
  'index.html',
  'style.css',
  'app.js',
  'gis-init.js',
  'sw.js',
  'pwa.js',
  'manifest.webmanifest',
  'src/lib/stream_client.js',
  'icons/icon-192.png',
  'icons/icon-512.png',
  '.gitignore',
];

const STALE_EMPTY_DIRS = ['server', 'src/types'];

function parseArgs(argv) {
  let target = DEFAULT_TARGET;
  let skipTests = false;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--skip-tests') {
      skipTests = true;
    } else if (argv[i] === '--target' && argv[i + 1]) {
      target = path.resolve(argv[++i]);
    }
  }
  return { target, skipTests };
}

function sha256(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

function removeIfEmptyDir(dirPath) {
  if (!fs.existsSync(dirPath)) return false;
  const stat = fs.statSync(dirPath);
  if (!stat.isDirectory()) return false;
  const entries = fs.readdirSync(dirPath);
  if (entries.length !== 0) return false;
  fs.rmdirSync(dirPath);
  return true;
}

function main() {
  const { target, skipTests } = parseArgs(process.argv.slice(2));

  if (!fs.existsSync(target) || !fs.statSync(target).isDirectory()) {
    console.error(`Target demo directory does not exist: ${target}`);
    process.exit(1);
  }

  if (!skipTests) {
    console.log('Running verification suites before syncing static bundle...\n');
    for (const suite of SUITES) {
      console.log(`-> node ${suite}`);
      execFileSync(process.execPath, [path.join(ROOT, suite)], {
        cwd: ROOT,
        stdio: 'inherit',
      });
    }
    console.log('');
  }

  let copied = 0;
  for (const rel of STATIC_FILES) {
    const src = path.join(ROOT, rel);
    const dst = path.join(target, rel);
    if (!fs.existsSync(src)) {
      console.error(`Missing source asset: ${src}`);
      process.exit(1);
    }
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.copyFileSync(src, dst);

    const srcHash = sha256(src);
    const dstHash = sha256(dst);
    if (srcHash !== dstHash) {
      console.error(`Checksum mismatch after copy: ${rel}`);
      process.exit(1);
    }
    copied++;
    console.log(`SYNCED ${rel} (${fs.statSync(dst).size} B, sha256:${dstHash.slice(0, 12)})`);
  }

  let removedDirs = 0;
  for (const relDir of STALE_EMPTY_DIRS) {
    if (removeIfEmptyDir(path.join(target, relDir))) {
      removedDirs++;
      console.log(`CLEANED empty dir: ${relDir}`);
    }
  }

  console.log(`\nSync complete: ${copied} static files verified in ${target} (${removedDirs} empty dir(s) removed).`);
}

main();
