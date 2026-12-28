import fs from 'node:fs';
import path from 'node:path';

const CONTENT_DIR = path.resolve('src/content');
const KEBAB_CASE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const EFFECT_KEYS = ['money', 'energy', 'fun', 'friendship'];
const VALID_SLOTS = ['morning', 'afternoon', 'evening'];
const VALID_ROLES = ['leader', 'cashier', 'foodie', 'health-guard'];

const errors = [];

function readJson(filename) {
  const fullPath = path.join(CONTENT_DIR, filename);
  return JSON.parse(fs.readFileSync(fullPath, 'utf8'));
}

function checkChallengeFile(filename) {
  const items = readJson(filename);
  const seenIds = new Set();

  for (const item of items) {
    if (!KEBAB_CASE.test(item.id ?? '')) {
      errors.push(`${filename}: invalid id "${item.id}"`);
    }
    if (seenIds.has(item.id)) {
      errors.push(`${filename}: duplicate id "${item.id}"`);
    }
    seenIds.add(item.id);

    if (!VALID_SLOTS.includes(item.slot)) {
      errors.push(`${filename}/${item.id}: invalid slot "${item.slot}"`);
    }
    if (!VALID_ROLES.includes(item.role)) {
      errors.push(`${filename}/${item.id}: invalid role "${item.role}"`);
    }

    let hasFreeOption = false;
    for (const opt of item.options ?? []) {
      for (const key of EFFECT_KEYS) {
        if (typeof opt.effects?.[key] !== 'number') {
          errors.push(`${filename}/${item.id}/${opt.id}: missing numeric effect "${key}"`);
        }
      }
      if ((opt.effects?.money ?? -1) >= 0) {
        hasFreeOption = true;
      }
    }
    if (!hasFreeOption) {
      errors.push(`${filename}/${item.id}: must include at least one free (money >= 0) option`);
    }
  }

  console.log(`Checked ${filename}: ${items.length} items`);
}

for (const file of ['darjeeling.json', 'goa.json', 'common.json']) {
  checkChallengeFile(file);
}

const destinations = readJson('destinations.json');
console.log(`Checked destinations.json: ${destinations.length} destinations`);

const hubsDir = path.join(CONTENT_DIR, 'hubs');
if (fs.existsSync(hubsDir)) {
  for (const file of fs.readdirSync(hubsDir).filter((f) => f.endsWith('.json'))) {
    const hub = JSON.parse(fs.readFileSync(path.join(hubsDir, file), 'utf8'));
    const limit = hub.halfExtent ?? 0;
    if (limit < 10) {
      errors.push(`hubs/${file}: halfExtent must be >= 10`);
    }
    const ids = new Set();
    for (const station of hub.stations ?? []) {
      if (!KEBAB_CASE.test(station.id ?? '') || ids.has(station.id)) {
        errors.push(`hubs/${file}: invalid or duplicate station id "${station.id}"`);
      }
      ids.add(station.id);
      if (Math.abs(station.x) >= limit || Math.abs(station.z) >= limit) {
        errors.push(`hubs/${file}/${station.id}: station outside hub bounds`);
      }
    }
    console.log(`Checked hubs/${file}: ${(hub.stations ?? []).length} stations`);
  }
}

if (errors.length > 0) {
  console.error('\nContent validation failed:');
  for (const err of errors) {
    console.error(` - ${err}`);
  }
  process.exit(1);
}

console.log('Content validation passed!');
