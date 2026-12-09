import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getMissionCategoryCounts,
  isMissionUnlocked,
  MISSION_CATALOG_200,
  MISSION_CATEGORY_META,
} from './missions200';
import { MissionCategory } from './types';

test('MISSION_CATALOG_200 contains exactly 200 unique playable missions across all 10 categories', () => {
  assert.equal(MISSION_CATALOG_200.length, 200, 'Must have exactly 200 missions');
  assert.equal(MISSION_CATEGORY_META.length, 10, 'Must have exactly 10 mission categories');

  const counts = getMissionCategoryCounts(MISSION_CATALOG_200);
  const expected: Record<MissionCategory, number> = {
    main_story: 25,
    police_investigation: 20,
    business_empire: 20,
    politics_elections: 20,
    racing_driving: 20,
    mountain_exploration: 20,
    ocean_island: 20,
    rescue_emergency: 15,
    social_development: 20,
    space_exploration: 20,
    alien_mystery: 0,
    moon_conspiracy_fiction: 0,
    secret_ops: 0,
  };

  let sum = 0;
  for (const [cat, target] of Object.entries(expected) as [MissionCategory, number][]) {
    assert.equal(counts[cat], target, `Category ${cat} must have exactly ${target} missions`);
    sum += counts[cat];
  }
  assert.equal(sum, 200);
});

test('All 200 missions have 100% unique IDs, titles, descriptions, valid checkpoints, and positive rewards', () => {
  const ids = new Set<string>();
  const titles = new Set<string>();
  const descriptions = new Set<string>();

  for (const m of MISSION_CATALOG_200) {
    assert.ok(m.id.length > 0);
    assert.ok(!ids.has(m.id), `Duplicate mission ID: ${m.id}`);
    ids.add(m.id);

    assert.ok(m.title.trim().length > 2);
    assert.ok(!titles.has(m.title), `Duplicate mission title: ${m.title}`);
    titles.add(m.title);

    assert.ok(m.description.trim().length > 10);
    assert.ok(!descriptions.has(m.description), `Duplicate mission description on ${m.id}`);
    descriptions.add(m.description);

    assert.ok(m.reward > 0, `Mission ${m.id} must have positive reward`);
    assert.ok(m.checkpoints.length >= 2, `Mission ${m.id} must have >= 2 checkpoints`);
    for (const cp of m.checkpoints) {
      assert.ok(Number.isFinite(cp.x) && Number.isFinite(cp.z), `Mission ${m.id} has non-finite coords`);
      assert.ok(cp.label.trim().length > 0, `Mission ${m.id} has empty checkpoint label`);
    }
  }
});

test('All 12 legacy v1-v5 mission IDs are preserved for backward compatibility', () => {
  const legacyIds = [
    'miss_escape_chase',
    'miss_retrieve_supercar',
    'miss_timed_sprint',
    'miss_friend_escape',
    'miss_airport_courier',
    'miss_rival_challenge',
    'miss_boxing_champ',
    'miss_territory_bazaar',
    'miss_political_rally',
    'miss_partner_recruit',
    'miss_narmada_unlock',
    'miss_city_rebuild',
  ];
  const idSet = new Set(MISSION_CATALOG_200.map((m) => m.id));
  for (const id of legacyIds) {
    assert.ok(idSet.has(id), `Legacy mission ID ${id} must remain in catalog`);
  }
});

test('Unlock chains reference valid existing mission IDs and are completely acyclic', () => {
  const byId = new Map(MISSION_CATALOG_200.map((m) => [m.id, m]));

  for (const m of MISSION_CATALOG_200) {
    if (m.unlockAfterId) {
      assert.ok(byId.has(m.unlockAfterId), `Mission ${m.id} references missing prereq ${m.unlockAfterId}`);
    }
    // Cycle detection
    const visited = new Set<string>([m.id]);
    let cur = m.unlockAfterId;
    while (cur) {
      assert.ok(!visited.has(cur), `Cycle detected in unlock chain at ${cur}`);
      visited.add(cur);
      cur = byId.get(cur)?.unlockAfterId;
    }
  }

  // Verify at least 10 initially unlocked missions (at least 1 per category)
  const initiallyUnlocked = MISSION_CATALOG_200.filter((m) => isMissionUnlocked(m, []));
  assert.ok(initiallyUnlocked.length >= 10, `Expected >=10 initially unlocked missions, got ${initiallyUnlocked.length}`);

  // Verify completing a prerequisite unlocks the next mission
  const lockedSample = MISSION_CATALOG_200.find((m) => Boolean(m.unlockAfterId));
  assert.ok(lockedSample && lockedSample.unlockAfterId);
  assert.equal(isMissionUnlocked(lockedSample, []), false);
  assert.equal(isMissionUnlocked(lockedSample, [lockedSample.unlockAfterId]), true);
});
