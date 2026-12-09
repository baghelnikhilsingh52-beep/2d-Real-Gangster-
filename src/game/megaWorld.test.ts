import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canAccessSecretLocation,
  CITY_GOVERNMENTS,
  CLASSIFIED_DOCUMENTS,
  computeExplorationProgress,
  computePropertySellValue,
  computeRealEstateHourlyCashflow,
  createInitialMegaWorldProgress,
  getCityGovernmentAt,
  getHomeRoomAtLocalPos,
  getMegaDistrictAt,
  getNearbySecretLocation,
  HOME_LAYOUT_PRESETS,
  HOME_TV_CHANNELS,
  HOME_WALL_COLOR_PRESETS,
  isSecretExpansionMissionUnlocked,
  MEGA_DISTRICTS,
  MEGA_PROPERTY_CATALOG,
  PROPERTY_CATEGORY_META,
  SECRET_EXPANSION_MISSIONS,
  SECRET_LOCATIONS,
} from './megaWorld';
import {
  ISLAND_DEFS,
  MAINLAND_COAST_END,
  MAINLAND_COAST_START,
  OCEAN_WORLD_LIMIT,
  PORT_DEFS,
  RIVER_BRIDGE_ZS,
  SHIPPING_ROUTES,
  WORLD_RADIUS,
} from './worldData';
import { deserializeSaveData, getDistrictAt, groundHeightAt } from './worldLogic';
import { MISSION_CATALOG_200 } from './missions200';

test('v7 Main City expands to ~10x playable area while preserving central Indrapur and adding 19 outer districts', () => {
  // Original v5/v6 mainland radius was 550m; ~10x area requires radius >= 1739m
  const areaRatio = (WORLD_RADIUS * WORLD_RADIUS) / (550 * 550);
  assert.ok(WORLD_RADIUS >= 1750, `Expected WORLD_RADIUS >= 1750, got ${WORLD_RADIUS}`);
  assert.ok(areaRatio >= 9.5, `Expected ~10x mainland area ratio, got ${areaRatio.toFixed(2)}x`);
  assert.ok(MAINLAND_COAST_START >= 1650 && MAINLAND_COAST_END > MAINLAND_COAST_START);
  assert.ok(RIVER_BRIDGE_ZS.length >= 9, 'Extended Narmada River has 9 drivable bridges');

  // All 19 new Mega-Districts exist & resolve cleanly via getDistrictAt / getMegaDistrictAt
  assert.equal(MEGA_DISTRICTS.length, 19);
  for (const d of MEGA_DISTRICTS) {
    assert.equal(getMegaDistrictAt(d.x, d.z)?.id, d.id, `District ${d.name} resolves at center`);
    assert.equal(getDistrictAt(d.x, d.z), d.name, `getDistrictAt returns ${d.name}`);
    assert.ok(groundHeightAt(d.x, d.z) >= 0, `District ${d.name} sits on dry mainland`);
  }

  // Diverse global architectural styles represented
  const styles = new Set(MEGA_DISTRICTS.map((d) => d.architectureStyle));
  assert.ok(styles.has('wooden') && styles.has('glass') && styles.has('stone') && styles.has('modern'));
});

test('v7 Five Ocean Regions expand to ~5x area each with 13 islands including secret Atoll-X', () => {
  assert.ok(OCEAN_WORLD_LIMIT >= 4500, 'Expanded 9.2km x 9.2km ocean boundary');
  assert.equal(ISLAND_DEFS.length, 13);
  assert.ok(ISLAND_DEFS.some((i) => i.id === 'isl_atoll_x_secret' && i.theme === 'secret_research'));
  assert.ok(PORT_DEFS.length >= 17 && SHIPPING_ROUTES.length >= 14);
});

test('Complete Real Estate Market covers all 10 categories with buy/sell (80%), hourly leasing, and interior presets', () => {
  assert.equal(PROPERTY_CATEGORY_META.length, 10);
  const presentCategories = new Set(MEGA_PROPERTY_CATALOG.map((p) => p.category));
  for (const meta of PROPERTY_CATEGORY_META) {
    assert.ok(presentCategories.has(meta.id), `Real estate catalog includes ${meta.label}`);
  }

  const mansion = MEGA_PROPERTY_CATALOG.find((p) => p.category === 'large_mansion')!;
  assert.equal(computePropertySellValue(mansion), Math.round(mansion.price * 0.8));

  const flowNoneLeased = computeRealEstateHourlyCashflow(['prop_shanti_flat'], []);
  assert.equal(flowNoneLeased.leasedCount, 0);
  assert.ok(flowNoneLeased.netHourlyIncome < 0, 'Unleased home incurs hourly upkeep');

  const flowLeased = computeRealEstateHourlyCashflow(['prop_shanti_flat', mansion.id], [mansion.id]);
  assert.equal(flowLeased.leasedCount, 1);
  assert.ok(flowLeased.grossRent === mansion.monthlyRentIncome);
  assert.ok(flowLeased.netHourlyIncome > 0, 'Leased estate generates net positive hourly cashflow');

  assert.ok(HOME_WALL_COLOR_PRESETS.length >= 6);
  assert.equal(HOME_LAYOUT_PRESETS.length, 4);
  assert.equal(HOME_TV_CHANNELS.length, 4);

  assert.equal(getHomeRoomAtLocalPos(0, 0, 3), 'Rooftop Terrace & Sky Deck');
  assert.equal(getHomeRoomAtLocalPos(5, 3, 2), 'Master Bedroom Suite');
  assert.equal(getHomeRoomAtLocalPos(5, -3, 1), 'Kitchen & Dining Bar');
  assert.equal(getHomeRoomAtLocalPos(0, 0, 1), 'Living Room & Entertainment Lounge');
});

test('16 Secret Locations (9 Gov + 6 Alien + 1 Fictional Moon Complex), 12 Classified Files, and Clearance Card gating', () => {
  assert.equal(SECRET_LOCATIONS.length, 16);
  assert.equal(SECRET_LOCATIONS.filter((s) => s.category === 'government').length, 9);
  assert.equal(SECRET_LOCATIONS.filter((s) => s.category === 'alien').length, 6);
  const moonSites = SECRET_LOCATIONS.filter((s) => s.category === 'moon_fiction');
  assert.equal(moonSites.length, 1);
  assert.equal(moonSites[0].id, 'sec_fictional_moon_complex');
  assert.ok(moonSites[0].fictionalNotice && moonSites[0].fictionalNotice.includes('FICTIONAL'));

  assert.equal(CLASSIFIED_DOCUMENTS.length, 12);

  // Clearance Card enforcement
  const atollSecret = SECRET_LOCATIONS.find((s) => s.id === 'sec_hidden_island_station')!;
  assert.equal(canAccessSecretLocation(atollSecret, 1).allowed, false);
  assert.equal(canAccessSecretLocation(atollSecret, 3).allowed, true);

  // Nearby secret detection
  const nearMoon = getNearbySecretLocation(moonSites[0].x + 5, moonSites[0].z - 5, 46);
  assert.equal(nearMoon?.secret.id, 'sec_fictional_moon_complex');
});

test('7-Mission Alien Research Campaign + 2 Fictional Moon Missions + 1 Secret Ops preserve MISSION_CATALOG_200', () => {
  assert.equal(MISSION_CATALOG_200.length, 200, 'Original 200-mission catalog stays untouched');
  assert.equal(SECRET_EXPANSION_MISSIONS.length, 10);

  const alienMissions = SECRET_EXPANSION_MISSIONS.filter((m) => m.category === 'alien_mystery');
  assert.equal(alienMissions.length, 7);
  assert.deepEqual(
    alienMissions.map((m) => m.title),
    [
      'Strange Signals',
      'Restricted Facility',
      'Classified Investigation',
      'Alien Discovery',
      'Unknown Technology',
      'Secret Island',
      'Final Discovery',
    ]
  );

  // Sequential mission + clearance unlock validation
  assert.equal(isSecretExpansionMissionUnlocked(alienMissions[0], [], 0).unlocked, true);
  assert.equal(isSecretExpansionMissionUnlocked(alienMissions[1], [], 0).unlocked, false);
  assert.equal(
    isSecretExpansionMissionUnlocked(alienMissions[1], [alienMissions[0].id], 0).unlocked,
    false,
    'Requires Clearance Lv.1'
  );
  assert.equal(
    isSecretExpansionMissionUnlocked(alienMissions[1], [alienMissions[0].id], 1).unlocked,
    true
  );

  // Fictional Moon missions explicitly tagged as fictional
  const moonMissions = SECRET_EXPANSION_MISSIONS.filter((m) => m.category === 'moon_conspiracy_fiction');
  assert.equal(moonMissions.length, 2);
  assert.ok(moonMissions.every((m) => m.introCutscene?.some((s) => Boolean(s.fictionalTag))));
});

test('6 Independent City Governments, exploration progress meter, and v6 -> v7 save migration', () => {
  assert.equal(CITY_GOVERNMENTS.length, 6);
  assert.equal(getCityGovernmentAt(0, 0).id, 'city_indrapur');
  assert.equal(getCityGovernmentAt(2980, 2880).id, 'city_mahasagar_central');
  assert.equal(getCityGovernmentAt(-720, -3080).id, 'city_kaveri_north');

  const init = createInitialMegaWorldProgress();
  const prog0 = computeExplorationProgress(init);
  assert.equal(prog0.totalDistricts, 19);
  assert.equal(prog0.totalSecrets, 16);
  assert.equal(prog0.totalDocuments, 12);
  assert.ok(prog0.percent >= 1 && prog0.percent <= 10);

  // Migrate an older v6 save JSON cleanly into v7 with full megaWorld progress
  const v6Raw = JSON.stringify({ version: 6, cash: 42000, ownedProperties: ['prop_shanti_flat'] });
  const migrated = deserializeSaveData(v6Raw);
  assert.equal(migrated.version, 7);
  assert.equal(migrated.cash, 42000);
  assert.equal(migrated.megaWorld.clearanceLevel, 0);
  assert.ok(Array.isArray(migrated.megaWorld.discoveredSecrets));
});
