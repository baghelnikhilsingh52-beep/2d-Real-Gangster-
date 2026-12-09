import { useCallback, useEffect, useRef, useState } from 'react';
import { IndrapurGameEngine, MobileInputState } from './game/engine';
import {
  ActiveDialogueState,
  ActiveJobState,
  ActiveMissionState,
  CharacterAppearance,
  CompanionState,
  CompletedMissionRecord,
  CutsceneSlide,
  DestructionStats,
  DynamicWorldState,
  GalleryPhoto,
  GameScreenState,
  GraphicsQuality,
  HomeLayoutPreset,
  HudSnapshot,
  NpcPersonality,
  OrgMemberRole,
  PedestrianDensity,
  PersistentSaveData,
  PlayableVehicleType,
  SavedOutfit,
  SmartphoneAppId,
  SpaceLocationId,
  WeaponId,
  WeatherType,
} from './game/types';
import {
  createInitialSaveData,
  FURNITURE_CATALOG,
  INITIAL_COMPANIONS,
  JOB_CATALOG,
  LANDMARKS,
  MEDICAL_CATALOG,
  MISSION_CATALOG,
  OUTFIT_CATALOG,
  PROPERTY_CATALOG,
  SPACECRAFT_PRICE,
  SPACEPORT_POS,
  VEHICLE_CATALOG,
  WEAPON_CATALOG,
} from './game/worldData';
import {
  applyArmorAndDamage,
  applyBankTransaction,
  computeBailCost,
  computeElectionOutcome,
  computeJobReward,
  computeTerritoryTribute,
  deserializeSaveData,
  formatClock,
  getRelationshipTier,
  SAVE_STORAGE_KEY,
  serializeSaveData,
  stepHealthRegeneration,
} from './game/worldLogic';
import {
  canAccessSecretLocation,
  CLASSIFIED_DOCUMENTS,
  computePropertySellValue,
  computeRealEstateHourlyCashflow,
  HOME_TV_CHANNELS,
  SECRET_EXPANSION_MISSIONS,
  SECRET_LOCATIONS,
} from './game/megaWorld';
import { stepDynamicWorldHour } from './game/worldSim';
import { soundEngine } from './game/audio';
import { TitleScreen } from './components/TitleScreen';
import { GameHUD } from './components/GameHUD';
import { SmartphoneModal } from './components/SmartphoneModal';
import { DialogueModal } from './components/DialogueModal';
import { OutcomeModal, PauseModal } from './components/PauseAndOutcomeModal';
import { WeaponWheelModal } from './components/WeaponWheelModal';
import { NarmadaStatsModal } from './components/NarmadaStatsModal';
import { FullMapModal } from './components/FullMapModal';
import { SpaceNavModal } from './components/SpaceNavModal';
import { MissionHubModal } from './components/MissionHubModal';
import { StoryCutsceneModal } from './components/StoryCutsceneModal';
import { QaDiagnosticModal } from './components/QaDiagnosticModal';
import type { QaDiagnosticReport } from './game/types';

const ALL_MISSIONS = [...MISSION_CATALOG, ...SECRET_EXPANSION_MISSIONS];
const TV_CHANNEL_SCREEN_HEX = ['#0ea5e9', '#14b8a6', '#f59e0b', '#a855f7'];

const DEFAULT_HUD: HudSnapshot = {
  playerX: 0,
  playerY: 0,
  playerZ: 23,
  playerYaw: Math.PI,
  speedKmh: 0,
  altitudeMeters: 0,
  inVehicle: false,
  vehicleName: '',
  vehicleType: null,
  vehicleCategory: null,
  vehicleHealth: 100,
  vehicleSubmerged: 0,
  inWater: false,
  underwater: false,
  oxygen: 100,
  cameraMode: 'third_person',
  hour: 9.5,
  day: 1,
  weather: 'clear',
  district: 'Rajwada Chowk',
  wantedLevel: 0,
  policeState: 'none',
  policeAlertText: null,
  isSitting: false,
  insidePropertyId: null,
  nearbyVehicle: null,
  nearbyInteract: null,
  waypoint: null,
  blips: [],
  activePedCount: 22,
  sunkVehicleId: null,
  equippedWeapon: 'pistol',
  ammoInClip: 12,
  reserveAmmo: 48,
  isReloading: false,
  isBlocking: false,
  isDodging: false,
  damageFlash: 0,
  narmadaCountdown: 0,
  blackoutActive: false,
  buildingsCollapsed: 0,
  vehiclesWrecked: 0,
  cityDamagePercent: 0,
  stamina: 100,
  impairmentTimer: 0,
  lastFallHeight: 0,
  comboStep: 0,
  insideBuildingName: null,
  insideBuildingType: null,
  currentFloor: 1,
  onRooftop: false,
  nearElevator: false,
  nearInteriorDoor: false,
  spacePhase: 'grounded',
  spaceLocation: 'earth_spaceport',
  spaceFuel: 100,
  spaceEnergy: 100,
  spaceAltitudeKm: 0,
  nearSpacecraft: false,
  inRestrictedZone: false,
  activeChunks: 9,
  ambulanceActive: false,
  isClimbing: false,
  terrainSlopeDeg: 0,
  oceanRegionId: 'mainland',
  oceanRegionName: 'Indrapur Mainland State',
  currentIslandName: null,
  nearPortId: null,
  nearPortName: null,
  waveHeight: 0,
  canEnterShipInterior: false,
  activeIslandCount: 0,
  season: 'summer',
  cityDevIndex: 42,
  citizenMood: 'Optimistic',
};

const PERSONALITY_CHAT_LINES: Record<NpcPersonality, string[]> = {
  Friendly: [
    'Always great running into you! Have you walked across the new Narmada bridges yet?',
    'If you need a reliable friend in Indrapur, you can count on me anytime.',
    'The evening breeze near the riverfront promenade is the best part of this city.',
  ],
  Streetwise: [
    'Word on the Ring Road is the Agni V12 Supercar handles corners like magic.',
    'Keep an eye on the police chopper if your wanted stars go up—duck through the North Express Tunnel!',
    'Downtown Sky Tower and Narmada Cargo Port are where the biggest payouts happen.',
  ],
  Cheerful: [
    'What a lively day in Indrapur! Let us ride over to Riverview Galleria or Shahi Dhaba!',
    'Did you see the planes taking off at Indrapur International Airport? So exciting!',
    'Hanging out together makes every drive twice as fun!',
  ],
  Busy: [
    'Tight schedule today, but I always have a minute to catch up with a neighbor.',
    'Traffic on Central Highway moves fast—good thing the city built three bridges over the Narmada.',
    'Catch me after shift if you want to cruise through Greenview Suburbs.',
  ],
};

const DIRECTION_LANDMARK_IDS = [
  'indrapur_airport',
  'indra_sky_tower',
  'narmada_port',
  'industrial_foundry',
  'north_express_tunnel',
  'rajwada_clocktower',
  'south_downtown_mall',
];

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<IndrapurGameEngine | null>(null);

  const initialSaveRef = useRef<PersistentSaveData | null>(null);
  const hasExistingSaveRef = useRef(false);
  if (!initialSaveRef.current) {
    const raw = typeof window !== 'undefined' ? window.localStorage.getItem(SAVE_STORAGE_KEY) : null;
    hasExistingSaveRef.current = Boolean(raw);
    initialSaveRef.current = deserializeSaveData(raw);
  }

  const [saveData, setSaveData] = useState<PersistentSaveData>(initialSaveRef.current);
  const saveDataRef = useRef<PersistentSaveData>(saveData);
  saveDataRef.current = saveData;

  const [screenState, setScreenState] = useState<GameScreenState>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('autostart') === '1' ? 'playing' : 'title';
  });
  const screenStateRef = useRef<GameScreenState>(screenState);
  screenStateRef.current = screenState;

  const [hud, setHud] = useState<HudSnapshot>({
    ...DEFAULT_HUD,
    hour: saveData.hour,
    day: saveData.day,
    weather: saveData.weather,
  });

  const [activeJob, setActiveJob] = useState<ActiveJobState | null>(null);
  const activeJobRef = useRef<ActiveJobState | null>(null);
  activeJobRef.current = activeJob;

  const [activeMission, setActiveMission] = useState<ActiveMissionState | null>(null);
  const activeMissionRef = useRef<ActiveMissionState | null>(null);
  activeMissionRef.current = activeMission;

  const [activeDialogue, setActiveDialogue] = useState<ActiveDialogueState | null>(null);
  const directionCursorRef = useRef(0);

  const [phoneOpen, setPhoneOpen] = useState(false);
  const [phoneApp, setPhoneApp] = useState<SmartphoneAppId>('home');
  const [fullMapOpen, setFullMapOpen] = useState(false);
  const [spaceNavOpen, setSpaceNavOpen] = useState(false);
  const [missionHubOpen, setMissionHubOpen] = useState(false);
  const [weaponWheelOpen, setWeaponWheelOpen] = useState(false);
  const [narmadaStatsModal, setNarmadaStatsModal] = useState<DestructionStats | null>(null);
  const [activeCutscene, setActiveCutscene] = useState<{
    title: string;
    subtitle?: string;
    slides: CutsceneSlide[];
  } | null>(null);
  const [tvChannelIdx, setTvChannelIdx] = useState<number>(-1);
  const lastHitTimeRef = useRef<number>(0);
  const lastSimHourRef = useRef<number>(Math.floor(saveData.hour));
  const [muted, setMuted] = useState(false);
  const [musicState, setMusicState] = useState(() => soundEngine.getMusicState());
  const [photos, setPhotos] = useState<GalleryPhoto[]>([]);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const [qaReport, setQaReport] = useState<QaDiagnosticReport | null>(null);
  const [qaRepairStatus, setQaRepairStatus] = useState<string | null>(null);

  const [companions, setCompanions] = useState<CompanionState[]>(() =>
    INITIAL_COMPANIONS.map((base) => {
      const saved = saveData.companions.find((c) => c.id === base.id);
      return saved ? { ...base, affinity: saved.affinity, relationship: saved.relationship } : base;
    })
  );
  const companionsRef = useRef<CompanionState[]>(companions);
  companionsRef.current = companions;

  const [outcomeSnapshot, setOutcomeSnapshot] = useState<{
    kind: 'arrest' | 'knockout';
    title: string;
    subtitle: string;
    finePaid: number;
    bailCost: number;
    politicalDiscountApplied: boolean;
    cashRemaining: number;
    completedJobs: number;
  } | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3400);
  }, []);

  const persistProgress = useCallback(
    (override?: Partial<PersistentSaveData>, silent = false) => {
      const pos = engineRef.current?.getPlayerPosition() || {
        x: saveDataRef.current.playerX,
        z: saveDataRef.current.playerZ,
      };
      const merged: PersistentSaveData = {
        ...saveDataRef.current,
        ...override,
        playerX: pos.x,
        playerZ: pos.z,
      };
      setSaveData(merged);
      saveDataRef.current = merged;
      try {
        window.localStorage.setItem(SAVE_STORAGE_KEY, serializeSaveData(merged));
        hasExistingSaveRef.current = true;
        if (!silent) showToast('Progress saved to Indrapur memory.');
      } catch {
        // Ignore storage quota errors
      }
    },
    [showToast]
  );

  const pushSms = useCallback((sender: string, text: string) => {
    const timeStr = formatClock(saveDataRef.current.hour);
    setSaveData((prev) => ({
      ...prev,
      messages: [
        { id: `sms_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`, sender, text, timeStr, read: false },
        ...prev.messages.slice(0, 24),
      ],
    }));
  }, []);

  // Mirror screen state to document.body.dataset.state & engine
  useEffect(() => {
    document.body.dataset.state = screenState;
    engineRef.current?.setScreenState(screenState);
    if (screenState === 'paused') {
      soundEngine.pauseRadio();
      setMusicState(soundEngine.getMusicState());
    }
  }, [screenState]);

  // Countdown tick for timed open-world missions
  useEffect(() => {
    if (screenState !== 'playing' || !activeMission || activeMission.timeRemainingSec === null) return;
    const id = window.setInterval(() => {
      setActiveMission((prev) => {
        if (!prev || prev.timeRemainingSec === null) return prev;
        const next = Math.max(0, prev.timeRemainingSec - 1);
        if (next <= 0) {
          engineRef.current?.setActiveMission(null);
          showToast(`Mission failed: ${prev.title} timer expired!`);
          return null;
        }
        const updated = { ...prev, timeRemainingSec: next };
        engineRef.current?.setActiveMission(updated);
        return updated;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [screenState, activeMission?.missionId, activeMission?.timeRemainingSec !== null, showToast]);

  // Passive out-of-combat health regeneration (1s cadence)
  useEffect(() => {
    if (screenState !== 'playing') return;
    const id = window.setInterval(() => {
      const cur = saveDataRef.current;
      if (cur.health >= 100 || cur.health <= 0) return;
      const outOfCombatSec = (performance.now() - lastHitTimeRef.current) / 1000;
      const nextHp = stepHealthRegeneration(cur.health, outOfCombatSec, cur.protectionLevel, 1.0);
      if (nextHp !== cur.health) {
        setSaveData((prev) => ({ ...prev, health: nextHp }));
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [screenState]);

  // Mount Three.js GameEngine ONCE in isolated ref container
  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    const init = saveDataRef.current;

    const engine = new IndrapurGameEngine(
      mount,
      init.appearance,
      init.graphics,
      init.pedestrianDensity,
      init.hour,
      init.day,
      init.weather,
      init.npcFriends,
      {
        onHudUpdate: (snap) => setHud(snap),
        onToast: (msg) => showToast(msg),
        onLandmarkInteract: (landmarkId) => {
          const lm = LANDMARKS.find((l) => l.id === landmarkId);
          if (!lm) return;
          if (lm.type === 'restaurant') {
            if (saveDataRef.current.cash < 120) {
              showToast('You need ₹120 for Shahi Thali & Masala Chai.');
              return;
            }
            setSaveData((prev) => ({
              ...prev,
              cash: prev.cash - 120,
              health: Math.min(100, prev.health + 25),
              energy: 100,
            }));
            soundEngine.playSfx('cash');
            showToast('Enjoyed hot Dal Baati Thali & Masala Chai! Energy restored.');
          } else if (lm.type === 'hospital') {
            const fee = Math.min(150, saveDataRef.current.cash);
            setSaveData((prev) => ({ ...prev, cash: prev.cash - fee, health: 100, energy: 100 }));
            showToast('Civil Hospital checkup complete. Full Health & Energy!');
          } else if (lm.type === 'petrol') {
            const fee = Math.min(100, saveDataRef.current.cash);
            setSaveData((prev) => ({ ...prev, cash: prev.cash - fee }));
            engineRef.current?.repairCurrentVehicle();
            showToast('Vehicle refueled & repaired to 100% at Bharat Fuel Station.');
          } else if (lm.type === 'police') {
            engineRef.current?.clearWantedLevel();
            showToast('Kotwali Thana: Your record is spotless.');
          } else if (lm.type === 'park' || lm.type === 'ghat') {
            engineRef.current?.toggleSit();
            setSaveData((prev) => ({ ...prev, energy: Math.min(100, prev.energy + 18) }));
          } else if (lm.type === 'mall' || lm.type === 'market') {
            setPhoneOpen(true);
            setPhoneApp(lm.type === 'mall' ? 'wardrobe' : 'jobs');
          } else if (lm.type === 'airport') {
            showToast('Indrapur Airport: Board the Garuda Helicopter, Private Plane, or Airliner on the tarmac!');
          } else if (lm.type === 'port') {
            showToast('Narmada Cargo Port: Heavy trucks and container cranes line the harbor.');
          } else if (lm.type === 'government') {
            setPhoneOpen(true);
            setPhoneApp('politics');
            showToast('Indrapur Vidhan Bhavan: City Hall & Politics Desk opened.');
          } else {
            showToast(`${lm.name} (${lm.district}) — Exploring Indrapur.`);
          }
        },
        onPropertyEnter: (propertyId) => {
          const prop = PROPERTY_CATALOG.find((p) => p.id === propertyId);
          if (!prop) return;
          if (saveDataRef.current.ownedProperties.includes(propertyId)) {
            const custom = saveDataRef.current.megaWorld.propertyCustomizations[propertyId];
            engineRef.current?.syncOwnedFurniture(saveDataRef.current.ownedFurniture);
            engineRef.current?.enterPropertyInterior(propertyId, custom?.wallColor, custom?.layout);
            showToast(`Welcome home to ${prop.name}`);
          } else {
            showToast(`${prop.name} is available in the Real Estate app for ₹${prop.price.toLocaleString('en-IN')}.`);
            setPhoneOpen(true);
            setPhoneApp('properties');
          }
        },
        onSecretInteract: (secretId) => {
          const sec = SECRET_LOCATIONS.find((s) => s.id === secretId);
          if (!sec) return;
          const cur = saveDataRef.current;
          const mw = cur.megaWorld;
          const nextDiscovered = mw.discoveredSecrets.includes(secretId)
            ? mw.discoveredSecrets
            : [...mw.discoveredSecrets, secretId];

          const access = canAccessSecretLocation(sec, mw.clearanceLevel);
          if (!access.allowed) {
            if (nextDiscovered !== mw.discoveredSecrets) {
              persistProgress({ megaWorld: { ...mw, discoveredSecrets: nextDiscovered } }, true);
            }
            showToast(access.reason || `Clearance Card Lv.${sec.requiredClearance} required.`);
            setPhoneOpen(true);
            setPhoneApp('intel');
            return;
          }

          const newDocs = CLASSIFIED_DOCUMENTS.filter(
            (d) => d.locationId === secretId && !mw.collectedDocuments.includes(d.id)
          );
          const nextDocs = [...mw.collectedDocuments, ...newDocs.map((d) => d.id)];
          const nextClearance = (
            sec.awardsClearance && sec.awardsClearance > mw.clearanceLevel
              ? sec.awardsClearance
              : mw.clearanceLevel
          ) as 0 | 1 | 2 | 3 | 4;
          const docBonus = newDocs.length * 1500;

          if (
            nextDiscovered !== mw.discoveredSecrets ||
            newDocs.length > 0 ||
            nextClearance !== mw.clearanceLevel
          ) {
            persistProgress(
              {
                cash: cur.cash + docBonus,
                megaWorld: {
                  ...mw,
                  clearanceLevel: nextClearance,
                  discoveredSecrets: nextDiscovered,
                  collectedDocuments: nextDocs,
                },
              },
              true
            );
            if (newDocs.length > 0) {
              soundEngine.playSfx('cash', 1.1);
              showToast(
                `Decrypted Classified File "${newDocs[0].title}"! +₹${docBonus.toLocaleString('en-IN')}${
                  nextClearance > mw.clearanceLevel ? ` · Clearance Lv.${nextClearance} Unlocked!` : ''
                }`
              );
            } else if (nextClearance > mw.clearanceLevel) {
              showToast(`Security Clearance upgraded to Level ${nextClearance}!`);
            }
          }

          engineRef.current?.enterSecretInterior(secretId);
        },
        onDiscoveryUpdate: (districtId, secretId) => {
          const cur = saveDataRef.current;
          const mw = cur.megaWorld;
          const addDist = districtId && !mw.discoveredDistricts.includes(districtId);
          const addSec = secretId && !mw.discoveredSecrets.includes(secretId);
          if (!addDist && !addSec) return;
          persistProgress(
            {
              megaWorld: {
                ...mw,
                discoveredDistricts: addDist
                  ? [...mw.discoveredDistricts, districtId]
                  : mw.discoveredDistricts,
                discoveredSecrets: addSec
                  ? [...mw.discoveredSecrets, secretId]
                  : mw.discoveredSecrets,
              },
            },
            true
          );
          if (addSec) {
            const sec = SECRET_LOCATIONS.find((s) => s.id === secretId);
            if (sec) showToast(`Secret Site Discovered: ${sec.name}!`);
          }
        },
        onBuildingEnter: (_buildingId, buildingName) => {
          showToast(`Entered ${buildingName} — Use stairs or elevator for 1F / 2F / Rooftop!`);
        },
        onSpaceMissionComplete: (missionId, reward, title) => {
          const cur = saveDataRef.current;
          if (cur.completedSpaceMissions.includes(missionId)) return;
          const timeStr = `Day ${cur.day} · ${formatClock(cur.hour)}`;
          persistProgress(
            {
              cash: cur.cash + reward,
              completedSpaceMissions: [...cur.completedSpaceMissions, missionId],
              transactions: [
                {
                  id: `tx_space_${Date.now()}`,
                  label: `ISRA Mission: ${title}`,
                  amount: reward,
                  type: 'credit',
                  timeStr,
                },
                ...cur.transactions.slice(0, 19),
              ],
            },
            true
          );
          soundEngine.playSfx('cash', 1.1);
          pushSms('ISRA Mission Control', `Space Mission "${title}" complete! Wired ₹${reward.toLocaleString('en-IN')}.`);
          showToast(`ISRA Space Mission Complete! +₹${reward.toLocaleString('en-IN')}`);
        },
        onSpacecraftPrompt: () => {
          setPhoneOpen(false);
          setFullMapOpen(false);
          setWeaponWheelOpen(false);
          setSpaceNavOpen(true);
        },
        onOpenDialogue: (dialogue) => {
          // Sync affinity/relationship from React companion list if companion
          if (dialogue.kind === 'companion') {
            const comp = companionsRef.current.find((c) => c.id === dialogue.entityId);
            if (comp) {
              setActiveDialogue({
                ...dialogue,
                affinity: comp.affinity,
                isFriend: true,
                following: comp.following,
                waiting: comp.waiting,
              });
              return;
            }
          }
          setActiveDialogue(dialogue);
        },
        onJobCheckpointReached: () => {
          const current = activeJobRef.current;
          if (!current) return;
          const def = JOB_CATALOG.find((j) => j.id === current.jobId);
          if (!def) return;
          if (current.stage === 'pickup') {
            const dropLm = LANDMARKS.find((l) => l.id === def.dropoffLandmarkId);
            if (!dropLm) return;
            const updated: ActiveJobState = {
              ...current,
              stage: 'dropoff',
              targetX: dropLm.x,
              targetZ: dropLm.z + dropLm.depth / 2 + 4,
              targetLabel: dropLm.name,
            };
            setActiveJob(updated);
            engineRef.current?.setActiveJob(updated);
            showToast(`Picked up! Now head to ${dropLm.name}.`);
          } else {
            const pay = current.reward;
            setActiveJob(null);
            engineRef.current?.setActiveJob(null);
            const timeStr = `Day ${saveDataRef.current.day} · ${formatClock(saveDataRef.current.hour)}`;
            persistProgress(
              {
                cash: saveDataRef.current.cash + pay,
                completedJobs: saveDataRef.current.completedJobs + 1,
                transactions: [
                  {
                    id: `tx_job_${Date.now()}`,
                    label: `Job Pay: ${current.title}`,
                    amount: pay,
                    type: 'credit',
                    timeStr,
                  },
                  ...saveDataRef.current.transactions.slice(0, 19),
                ],
              },
              true
            );
            pushSms(def.employer, `Great work on ${def.title}! Paid ₹${pay.toLocaleString('en-IN')} to your wallet.`);
            showToast(`Job Complete! Earned ₹${pay.toLocaleString('en-IN')}.`);
          }
        },
        onMissionCheckpointReached: () => {
          const current = activeMissionRef.current;
          if (!current) return;
          const def = ALL_MISSIONS.find((m) => m.id === current.missionId);
          if (!def) return;
          const nextIdx = current.checkpointIdx + 1;
          if (nextIdx < def.checkpoints.length) {
            const nextCp = def.checkpoints[nextIdx];
            const updated: ActiveMissionState = {
              ...current,
              checkpointIdx: nextIdx,
              targetX: nextCp.x,
              targetZ: nextCp.z,
              targetLabel: nextCp.label,
            };
            setActiveMission(updated);
            engineRef.current?.setActiveMission(updated);
            showToast(`Checkpoint cleared! Next: ${nextCp.label}`);
          } else {
            const hasComp = engineRef.current?.hasActiveFollowingCompanion() ?? false;
            const bonus = hasComp ? 400 : 0;
            const totalPay = current.reward + bonus;
            setActiveMission(null);
            engineRef.current?.setActiveMission(null);
            engineRef.current?.clearWantedLevel();
            const timeStr = `Day ${saveDataRef.current.day} · ${formatClock(saveDataRef.current.hour)}`;

            const curSave = saveDataRef.current;
            const nextCompletedIds = curSave.completedMissionIds.includes(def.id)
              ? curSave.completedMissionIds
              : [...curSave.completedMissionIds, def.id];
            const historyEntry: CompletedMissionRecord = {
              missionId: def.id,
              title: def.title,
              category: def.category || 'main_story',
              reward: totalPay,
              completedDay: curSave.day,
              completedTimeStr: formatClock(curSave.hour),
            };

            const nextPolitics = {
              ...curSave.politics,
              publicReputation: Math.min(
                100,
                curSave.politics.publicReputation + (def.reputationReward || 3)
              ),
            };

            const patch: Partial<PersistentSaveData> = {
              cash: curSave.cash + totalPay,
              completedMissions: Math.max(curSave.completedMissions + 1, nextCompletedIds.length),
              completedMissionIds: nextCompletedIds,
              missionHistory: [historyEntry, ...curSave.missionHistory.slice(0, 199)],
              politics: nextPolitics,
              transactions: [
                {
                  id: `tx_miss_${Date.now()}`,
                  label: `Mission: ${current.title}`,
                  amount: totalPay,
                  type: 'credit',
                  timeStr,
                },
                ...curSave.transactions.slice(0, 19),
              ],
            };

            if (def.category === 'social_development') {
              patch.worldSim = {
                ...curSave.worldSim,
                cityDevelopmentIndex: Math.min(100, curSave.worldSim.cityDevelopmentIndex + 3),
              };
            }

            if (def.unlocksNarmada) {
              patch.narmadaUnlocked = true;
              if (!curSave.weapons.some((w) => w.id === 'narmada_bomb')) {
                patch.weapons = [
                  ...curSave.weapons,
                  { id: 'narmada_bomb', ammoInClip: 1, reserveAmmo: 1, upgradeLevel: 1 },
                ];
              }
              showToast('Fictional NARMADA BOMB Superweapon unlocked in Weapon Wheel [Q]!');
            }
            if (def.rebuildsCity) {
              engineRef.current?.rebuildAllDestroyedStructures();
              patch.destruction = {
                ...curSave.destruction,
                buildingsCollapsed: 0,
                vehiclesWrecked: 0,
                cityDamagePercent: 0,
                needsRebuild: false,
                activeBlackoutSec: 0,
              };
              patch.politics = {
                ...nextPolitics,
                publicReputation: Math.min(100, nextPolitics.publicReputation + 15),
                politicalInfluence: Math.min(100, nextPolitics.politicalInfluence + 14),
              };
            }
            if (def.targetDistrictId) {
              patch.territories = curSave.territories.map((t) =>
                t.id === def.targetDistrictId ? { ...t, owner: 'player', influence: 80 } : t
              );
            }
            if (def.kind === 'political_mission' || def.category === 'politics_elections') {
              patch.politics = {
                ...(patch.politics || nextPolitics),
                publicReputation: Math.min(100, (patch.politics || nextPolitics).publicReputation + 8),
                politicalInfluence: Math.min(100, (patch.politics || nextPolitics).politicalInfluence + 12),
              };
            }
            if (def.kind === 'partner_recruitment') {
              const targetId = def.companionId || 'comp_meera';
              const comp = INITIAL_COMPANIONS.find((c) => c.id === targetId);
              if (comp && !curSave.orgMembers.some((m) => m.id === comp.id)) {
                patch.orgMembers = [
                  ...curSave.orgMembers,
                  {
                    id: comp.id,
                    name: comp.name,
                    role: 'Scout',
                    loyalty: 82,
                    onMission: false,
                    assignedDistrictId: 'terr_rajwada',
                  },
                ];
              }
            }

            if (def.awardsClearance || def.unlocksDocumentId) {
              const mw = curSave.megaWorld;
              const nextLv = (
                def.awardsClearance && def.awardsClearance > mw.clearanceLevel
                  ? def.awardsClearance
                  : mw.clearanceLevel
              ) as 0 | 1 | 2 | 3 | 4;
              const nextDocs =
                def.unlocksDocumentId && !mw.collectedDocuments.includes(def.unlocksDocumentId)
                  ? [...mw.collectedDocuments, def.unlocksDocumentId]
                  : mw.collectedDocuments;
              patch.megaWorld = {
                ...mw,
                clearanceLevel: nextLv,
                collectedDocuments: nextDocs,
              };
            }

            persistProgress(patch, true);
            pushSms(
              def.giver,
              `Mission "${def.title}" complete! Transferred ₹${totalPay.toLocaleString('en-IN')}${bonus > 0 ? ' (includes ₹400 friend bonus)' : ''}.`
            );
            if (def.outroCutscene && def.outroCutscene.length > 0) {
              setActiveCutscene({
                title: `${def.title} — Complete`,
                subtitle: def.chapterTitle,
                slides: def.outroCutscene,
              });
            }
            if (!def.unlocksNarmada) {
              showToast(
                `Mission Complete (${nextCompletedIds.length}/${ALL_MISSIONS.length})! +₹${totalPay.toLocaleString('en-IN')}${
                  def.awardsClearance ? ` · Clearance Lv.${def.awardsClearance}` : ''
                }`
              );
            }
          }
        },
        onMissionFailed: (reason) => {
          setActiveMission(null);
          engineRef.current?.setActiveMission(null);
          showToast(`Mission Failed: ${reason}`);
        },
        onArrested: (_fine, stars) => {
          const cur = saveDataRef.current;
          const bailCost = computeBailCost(
            stars,
            cur.politics.playerIsMayor,
            cur.politics.policeCommissionerOpinion
          );
          const discountApplied =
            cur.politics.playerIsMayor || cur.politics.policeCommissionerOpinion >= 70;
          if (activeMissionRef.current) {
            setActiveMission(null);
            engineRef.current?.setActiveMission(null);
          }
          setOutcomeSnapshot({
            kind: 'arrest',
            title: `Kotwali Detained (${stars}★)`,
            subtitle:
              'Kotwali Police escorted you to Indrapur Central Thana. Post bail immediately or serve time.',
            finePaid: bailCost,
            bailCost,
            politicalDiscountApplied: discountApplied,
            cashRemaining: cur.cash,
            completedJobs: cur.completedJobs,
          });
          setPhoneOpen(false);
          setWeaponWheelOpen(false);
          setActiveDialogue(null);
          setScreenState('gameover');
        },
        onPlayerDamaged: (incomingDmg, source, isBlocking, isDodging) => {
          const cur = saveDataRef.current;
          const res = applyArmorAndDamage(
            cur.health,
            cur.armor,
            cur.helmetDurability,
            incomingDmg,
            isBlocking,
            isDodging,
            cur.protectionLevel
          );
          if (res.evaded) {
            showToast(`Dodged ${source}!`);
            return;
          }
          lastHitTimeRef.current = performance.now();
          engineRef.current?.triggerDamageFlash(Math.min(1, 0.35 + res.healthLost / 30));
          engineRef.current?.syncPlayerProtection(res.armor, res.helmetDurability);

          if (res.knockedOut) {
            const fee = Math.min(250, cur.cash);
            const remaining = cur.cash - fee;
            engineRef.current?.clearWantedLevel();
            engineRef.current?.teleportPlayer(-44, 58);
            persistProgress(
              {
                cash: remaining,
                health: 100,
                armor: res.armor,
                helmetDurability: res.helmetDurability,
                energy: 100,
              },
              true
            );
            setOutcomeSnapshot({
              kind: 'knockout',
              title: 'Civil Hospital Recovery',
              subtitle: `Knocked out by ${source}. Indrapur Civil Hospital restored you to full health.`,
              finePaid: fee,
              bailCost: fee,
              politicalDiscountApplied: false,
              cashRemaining: remaining,
              completedJobs: cur.completedJobs,
            });
            setPhoneOpen(false);
            setWeaponWheelOpen(false);
            setActiveDialogue(null);
            setScreenState('gameover');
            return;
          }

          setSaveData((prev) => ({
            ...prev,
            health: res.health,
            armor: res.armor,
            helmetDurability: res.helmetDurability,
          }));
        },
        onWeaponAmmoChanged: (weaponId, ammoInClip, reserveAmmo) => {
          setSaveData((prev) => ({
            ...prev,
            weapons: prev.weapons.map((w) =>
              w.id === weaponId ? { ...w, ammoInClip, reserveAmmo } : w
            ),
          }));
        },
        onDestructionUpdate: (stats) => {
          setSaveData((prev) => ({ ...prev, destruction: stats }));
        },
        onNarmadaDetonated: (stats) => {
          persistProgress({ destruction: stats }, true);
          setNarmadaStatsModal(stats);
        },
        onEnemyDefeated: (rewardCash, label) => {
          persistProgress({ cash: saveDataRef.current.cash + rewardCash }, true);
          soundEngine.playSfx('cash');
          showToast(`Defeated ${label}! +₹${rewardCash}`);
        },
        onClockAdvance: (hour, day) => {
          const cur = saveDataRef.current;
          saveDataRef.current = { ...cur, hour, day };
          const intHour = Math.floor(hour);
          if (intHour !== lastSimHourRef.current) {
            lastSimHourRef.current = intHour;
            const simStep = stepDynamicWorldHour(cur.worldSim, cur.politics, day);
            const realEstateFlow = computeRealEstateHourlyCashflow(
              cur.ownedProperties,
              cur.megaWorld.leasedProperties
            );
            const nextBank = Math.max(
              0,
              cur.bankBalance + simStep.hourlyBusinessNet + realEstateFlow.netHourlyIncome
            );
            const nextSave: PersistentSaveData = {
              ...cur,
              hour,
              day,
              bankBalance: nextBank,
              worldSim: simStep.nextWorld,
            };
            saveDataRef.current = nextSave;
            setSaveData(nextSave);
            engineRef.current?.syncDynamicWorldVisuals(simStep.nextWorld, cur.politics.festivalActive);
            if (simStep.completedProjectName) {
              showToast(`3D Landmark Completed: ${simStep.completedProjectName}!`);
            }
          }
        },
      }
    );

    engineRef.current = engine;
    engine.syncOwnedFurniture(init.ownedFurniture);
    engine.syncPlayerProtection(init.armor, init.helmetDurability);
    engine.setSpacecraftUnlocked(init.spacecraftUnlocked);
    engine.setCompletedSpaceMissions(init.completedSpaceMissions);
    engine.syncDynamicWorldVisuals(init.worldSim, init.politics.festivalActive);
    const startWeap =
      init.weapons.find((w) => w.id === init.equippedWeapon) ||
      init.weapons[0] || { id: 'fists' as WeaponId, ammoInClip: 0, reserveAmmo: 0, upgradeLevel: 1 };
    engine.syncEquippedWeapon(
      startWeap.id,
      startWeap.ammoInClip,
      startWeap.reserveAmmo,
      startWeap.upgradeLevel
    );
    if (screenStateRef.current === 'playing') {
      engine.setScreenState('playing');
    }

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [persistProgress, pushSms, showToast]);

  // Keep 3D construction sites, seasons, and citizen mood visuals synced to engine
  useEffect(() => {
    engineRef.current?.syncDynamicWorldVisuals(saveData.worldSim, saveData.politics.festivalActive);
  }, [saveData.worldSim, saveData.politics.festivalActive]);

  // Global keyboard shortcuts (Title Enter/Space, Pause Esc/P, Phone Tab, Mute M)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (screenStateRef.current === 'title' && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        soundEngine.unlock();
        setScreenState('playing');
        return;
      }

      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (qaReport) {
          setQaReport(null);
          return;
        }
        if (narmadaStatsModal) {
          setNarmadaStatsModal(null);
          return;
        }
        if (weaponWheelOpen) {
          setWeaponWheelOpen(false);
          return;
        }
        if (activeDialogue) {
          setActiveDialogue(null);
          return;
        }
        if (missionHubOpen) {
          setMissionHubOpen(false);
          return;
        }
        if (spaceNavOpen) {
          setSpaceNavOpen(false);
          return;
        }
        if (fullMapOpen) {
          setFullMapOpen(false);
          return;
        }
        if (phoneOpen) {
          setPhoneOpen(false);
          return;
        }
        if (screenStateRef.current === 'playing') {
          setScreenState('paused');
        } else if (screenStateRef.current === 'paused') {
          setScreenState('playing');
        }
        return;
      }

      if (e.code === 'F9' && (screenStateRef.current === 'playing' || screenStateRef.current === 'paused')) {
        e.preventDefault();
        setQaRepairStatus(null);
        setQaReport((prev) => (prev ? null : engineRef.current?.runLiveQaDiagnostics() || null));
        return;
      }

      if (e.code === 'KeyJ' && screenStateRef.current === 'playing') {
        e.preventDefault();
        setActiveDialogue(null);
        setWeaponWheelOpen(false);
        setFullMapOpen(false);
        setSpaceNavOpen(false);
        setPhoneOpen(false);
        setMissionHubOpen((o) => !o);
        return;
      }

      if (
        e.code === 'KeyQ' &&
        screenStateRef.current === 'playing' &&
        !phoneOpen &&
        !activeDialogue &&
        !fullMapOpen &&
        !spaceNavOpen &&
        !missionHubOpen
      ) {
        e.preventDefault();
        setWeaponWheelOpen((o) => !o);
        return;
      }

      if (e.code === 'Tab' && screenStateRef.current === 'playing') {
        e.preventDefault();
        setActiveDialogue(null);
        setWeaponWheelOpen(false);
        setFullMapOpen(false);
        setSpaceNavOpen(false);
        setMissionHubOpen(false);
        setPhoneOpen((o) => !o);
        return;
      }

      if (e.code === 'KeyM' && screenStateRef.current === 'playing') {
        const nextMuted = soundEngine.toggleMute();
        setMuted(nextMuted);
        setMusicState(soundEngine.getMusicState());
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phoneOpen, activeDialogue, weaponWheelOpen, narmadaStatsModal, fullMapOpen, spaceNavOpen, missionHubOpen, qaReport]);

  const handleUnlockSpacecraft = useCallback(() => {
    const cur = saveDataRef.current;
    if (cur.spacecraftUnlocked) {
      showToast('Indra-V1 Orbital Shuttle is already unlocked!');
      return;
    }
    if (cur.cash < SPACECRAFT_PRICE) {
      showToast(`Need ₹${SPACECRAFT_PRICE.toLocaleString('en-IN')} to unlock Indra-V1 Orbital Shuttle.`);
      return;
    }
    const timeStr = `Day ${cur.day} · ${formatClock(cur.hour)}`;
    persistProgress(
      {
        cash: cur.cash - SPACECRAFT_PRICE,
        spacecraftUnlocked: true,
        transactions: [
          {
            id: `tx_shuttle_${Date.now()}`,
            label: 'ISRA Indra-V1 Orbital Shuttle License',
            amount: SPACECRAFT_PRICE,
            type: 'debit',
            timeStr,
          },
          ...cur.transactions.slice(0, 19),
        ],
      },
      true
    );
    engineRef.current?.setSpacecraftUnlocked(true);
    soundEngine.playSfx('cash', 1.2);
    showToast('Indra-V1 Orbital Shuttle UNLOCKED! Launch anytime from Spaceport or Space Control!');
  }, [persistProgress, showToast]);

  const handleStartGame = (fresh: boolean) => {
    soundEngine.unlock();
    if (fresh) {
      const reset = createInitialSaveData();
      setSaveData(reset);
      saveDataRef.current = reset;
      window.localStorage.removeItem(SAVE_STORAGE_KEY);
      engineRef.current?.updatePlayerAppearance(reset.appearance);
      engineRef.current?.applyPedestrianDensity(reset.pedestrianDensity);
      engineRef.current?.setClock(reset.hour, reset.day);
      engineRef.current?.setWeather(reset.weather);
      engineRef.current?.teleportPlayer(reset.playerX, reset.playerZ);
      engineRef.current?.clearWantedLevel();
      engineRef.current?.syncPlayerProtection(reset.armor, reset.helmetDurability);
      engineRef.current?.setSpacecraftUnlocked(reset.spacecraftUnlocked);
      engineRef.current?.setCompletedSpaceMissions(reset.completedSpaceMissions);
      const resetWeap = reset.weapons.find((w) => w.id === reset.equippedWeapon) || reset.weapons[0];
      if (resetWeap) {
        engineRef.current?.syncEquippedWeapon(
          resetWeap.id,
          resetWeap.ammoInClip,
          resetWeap.reserveAmmo,
          resetWeap.upgradeLevel
        );
      }
      engineRef.current?.rebuildAllDestroyedStructures();
      engineRef.current?.syncDynamicWorldVisuals(reset.worldSim, reset.politics.festivalActive);
      setActiveJob(null);
      setActiveMission(null);
      setActiveDialogue(null);
      setWeaponWheelOpen(false);
      setMissionHubOpen(false);
      setNarmadaStatsModal(null);
      engineRef.current?.setActiveJob(null);
      engineRef.current?.setActiveMission(null);
    }
    setScreenState('playing');
  };

  const handleSelectGraphics = (q: GraphicsQuality) => {
    engineRef.current?.applyGraphicsQuality(q);
    persistProgress({ graphics: q }, true);
    showToast(`Graphics set to ${q.toUpperCase()}`);
  };

  const handleSelectPedestrianDensity = (d: PedestrianDensity) => {
    engineRef.current?.applyPedestrianDensity(d);
    persistProgress({ pedestrianDensity: d }, true);
    showToast(`Pedestrian density set to ${d.toUpperCase()}`);
  };

  const handleStartMission = (missionId: string) => {
    const def = ALL_MISSIONS.find((m) => m.id === missionId);
    if (!def || def.checkpoints.length === 0) return;

    // Cancel active job so waypoints don't conflict
    setActiveJob(null);
    engineRef.current?.setActiveJob(null);

    const first = def.checkpoints[0];
    const state: ActiveMissionState = {
      missionId: def.id,
      category: def.category,
      difficulty: def.difficulty,
      kind: def.kind,
      title: def.title,
      description: def.description,
      giver: def.giver,
      reward: def.reward,
      reputationReward: def.reputationReward,
      checkpointIdx: 0,
      totalCheckpoints: def.checkpoints.length,
      objectives: def.checkpoints.map((c) => c.label),
      targetX: first.x,
      targetZ: first.z,
      targetLabel: first.label,
      timeRemainingSec: def.timeLimitSec ?? null,
      requireEvadePolice: def.kind === 'escape_chase' || def.kind === 'friend_escape',
      companionBonus: Boolean(def.companionId),
      targetDistrictId: def.targetDistrictId,
      unlocksNarmada: def.unlocksNarmada,
      rebuildsCity: def.rebuildsCity,
    };

    if (def.spawnVehicleType) {
      const spec = VEHICLE_CATALOG.find((v) => v.type === def.spawnVehicleType);
      if (spec) {
        engineRef.current?.summonPlayerVehicle(
          `mission_veh_${def.id}`,
          spec.type,
          spec.name,
          spec.defaultColor
        );
      }
    }
    if (def.companionId) {
      engineRef.current?.setCompanionFollowing(def.companionId, true, false);
      setCompanions((prev) =>
        prev.map((c) => (c.id === def.companionId ? { ...c, following: true, waiting: false } : c))
      );
    }
    if (def.wantedStars) {
      engineRef.current?.setWantedStars(Math.min(6, Math.max(1, def.wantedStars)));
    }
    const hasCombatObjective =
      def.kind === 'boxing_tournament' ||
      def.kind === 'territory_takeover' ||
      (def.category === 'police_investigation' &&
        def.checkpoints.some((c) => c.objectiveType === 'arrest' || c.objectiveType === 'pursuit'));
    if (hasCombatObjective) {
      engineRef.current?.spawnMissionHostiles(first.x, first.z, 3, def.kind === 'boxing_tournament');
    }

    setActiveMission(state);
    engineRef.current?.setActiveMission(state);
    setPhoneOpen(false);
    setMissionHubOpen(false);
    setWeaponWheelOpen(false);
    if (def.introCutscene && def.introCutscene.length > 0) {
      setActiveCutscene({
        title: def.title,
        subtitle: def.chapterTitle,
        slides: def.introCutscene,
      });
    }
    soundEngine.playSfx('interact');
    showToast(`Mission Started: ${def.title}! Follow the golden GPS beacon.`);
  };

  const handleCancelMission = () => {
    setActiveMission(null);
    engineRef.current?.setActiveMission(null);
    showToast('Mission aborted.');
  };

  const handleAcceptJob = (jobId: string) => {
    const def = JOB_CATALOG.find((j) => j.id === jobId);
    if (!def || def.isBusiness) return;
    const pick = LANDMARKS.find((l) => l.id === def.pickupLandmarkId);
    const drop = LANDMARKS.find((l) => l.id === def.dropoffLandmarkId);
    if (!pick || !drop) return;
    setActiveMission(null);
    engineRef.current?.setActiveMission(null);
    const dist = Math.hypot(drop.x - pick.x, drop.z - pick.z);
    const reward = computeJobReward(def.basePay, dist, true);
    const job: ActiveJobState = {
      jobId: def.id,
      title: def.title,
      category: def.category,
      stage: 'pickup',
      targetX: pick.x,
      targetZ: pick.z + pick.depth / 2 + 4,
      targetLabel: pick.name,
      reward,
      startedAtHour: hud.hour,
    };
    setActiveJob(job);
    engineRef.current?.setActiveJob(job);
    setPhoneOpen(false);
    soundEngine.playSfx('interact');
    showToast(`Accepted ${def.title}! Head to ${pick.name}.`);
  };

  const handleBuyBusiness = (jobId: string) => {
    const def = JOB_CATALOG.find((j) => j.id === jobId);
    if (!def || !def.businessCost) return;
    if (saveData.cash < def.businessCost) {
      showToast(`Need ₹${def.businessCost.toLocaleString('en-IN')} cash to purchase.`);
      return;
    }
    soundEngine.playSfx('cash');
    persistProgress({
      cash: saveData.cash - def.businessCost,
      ownedBusinesses: [...saveData.ownedBusinesses, jobId],
    });
    showToast(`You now own ${def.title}!`);
  };

  const handleCollectSalary = () => {
    const total = JOB_CATALOG.filter(
      (j) => j.isBusiness && saveData.ownedBusinesses.includes(j.id)
    ).reduce((sum, j) => sum + (j.passiveIncome || 0), 0);
    if (total <= 0) return;
    soundEngine.playSfx('cash');
    persistProgress({
      bankBalance: saveData.bankBalance + total,
      transactions: [
        {
          id: `tx_biz_${Date.now()}`,
          label: 'Business Daily Profit Deposit',
          amount: total,
          type: 'credit',
          timeStr: `Day ${hud.day} · ${formatClock(hud.hour)}`,
        },
        ...saveData.transactions.slice(0, 19),
      ],
    });
    showToast(`₹${total.toLocaleString('en-IN')} deposited into your Bank!`);
  };

  const handleBuyVehicle = (type: PlayableVehicleType, color: string) => {
    const spec = VEHICLE_CATALOG.find((v) => v.type === type);
    if (!spec) return;
    if (saveData.cash < spec.price) {
      showToast(`Need ₹${spec.price.toLocaleString('en-IN')} cash to buy ${spec.name}.`);
      return;
    }
    const id = `veh_${type}_${Date.now()}`;
    const newOwned = { id, type, name: spec.name, color, storedInGarage: false };
    soundEngine.playSfx('cash');
    persistProgress({
      cash: saveData.cash - spec.price,
      ownedVehicles: [...saveData.ownedVehicles, newOwned],
    });
    engineRef.current?.summonPlayerVehicle(id, type, spec.name, color);
    setPhoneOpen(false);
    showToast(`Purchased & delivered ${spec.name} nearby!`);
  };

  const handleSummonVehicle = (vehId: string) => {
    const ov = saveData.ownedVehicles.find((v) => v.id === vehId);
    if (!ov) return;
    engineRef.current?.summonPlayerVehicle(ov.id, ov.type, ov.name, ov.color);
    persistProgress(
      {
        ownedVehicles: saveData.ownedVehicles.map((v) =>
          v.id === vehId ? { ...v, storedInGarage: false } : v
        ),
      },
      true
    );
    setPhoneOpen(false);
    showToast(`${ov.name} delivered nearby!`);
  };

  const handleRecolorVehicle = (vehId: string, color: string) => {
    const ov = saveData.ownedVehicles.find((v) => v.id === vehId);
    if (!ov) return;
    persistProgress(
      {
        ownedVehicles: saveData.ownedVehicles.map((v) => (v.id === vehId ? { ...v, color } : v)),
      },
      true
    );
    engineRef.current?.summonPlayerVehicle(ov.id, ov.type, ov.name, color);
    showToast(`${ov.name} repainted!`);
  };

  const handleBuyProperty = (propId: string) => {
    const prop = PROPERTY_CATALOG.find((p) => p.id === propId);
    if (!prop) return;
    if (saveData.ownedProperties.includes(propId)) return;
    if (saveData.cash < prop.price) {
      showToast(`Need ₹${prop.price.toLocaleString('en-IN')} cash.`);
      return;
    }
    soundEngine.playSfx('cash');
    persistProgress({
      cash: saveData.cash - prop.price,
      ownedProperties: [...saveData.ownedProperties, propId],
    });
    showToast(`Acquired ${prop.name}! You can enter, customize, or lease it anytime.`);
  };

  const handleSellProperty = (propId: string) => {
    const prop = PROPERTY_CATALOG.find((p) => p.id === propId);
    if (!prop || !saveData.ownedProperties.includes(propId)) return;
    const sellValue = computePropertySellValue(prop);
    if (hud.insidePropertyId === propId) {
      engineRef.current?.exitPropertyInterior();
    }
    soundEngine.playSfx('cash');
    persistProgress({
      cash: saveData.cash + sellValue,
      ownedProperties: saveData.ownedProperties.filter((id) => id !== propId),
      megaWorld: {
        ...saveData.megaWorld,
        leasedProperties: saveData.megaWorld.leasedProperties.filter((id) => id !== propId),
      },
    });
    showToast(`Sold ${prop.name} for ₹${sellValue.toLocaleString('en-IN')} (80% market value).`);
  };

  const handleToggleLeaseProperty = (propId: string) => {
    const prop = PROPERTY_CATALOG.find((p) => p.id === propId);
    if (!prop || !saveData.ownedProperties.includes(propId)) return;
    const isLeased = saveData.megaWorld.leasedProperties.includes(propId);
    const nextLeased = isLeased
      ? saveData.megaWorld.leasedProperties.filter((id) => id !== propId)
      : [...saveData.megaWorld.leasedProperties, propId];
    persistProgress(
      {
        megaWorld: {
          ...saveData.megaWorld,
          leasedProperties: nextLeased,
        },
      },
      true
    );
    showToast(
      isLeased
        ? `Ended tenant lease on ${prop.name}.`
        : `Leased out ${prop.name} for +₹${prop.monthlyRentIncome.toLocaleString('en-IN')}/hr!`
    );
  };

  const handleCustomizeProperty = (
    propId: string,
    patch: { wallColor?: string; layout?: HomeLayoutPreset }
  ) => {
    const existing = saveData.megaWorld.propertyCustomizations[propId] || {
      wallColor: '#f4e8d6',
      layout: 'classic' as HomeLayoutPreset,
      leasedOut: false,
      storedItems: [],
    };
    const nextCustom = { ...existing, ...patch };
    persistProgress(
      {
        megaWorld: {
          ...saveData.megaWorld,
          propertyCustomizations: {
            ...saveData.megaWorld.propertyCustomizations,
            [propId]: nextCustom,
          },
        },
      },
      true
    );
    engineRef.current?.applyHomeCustomization(nextCustom.wallColor, nextCustom.layout);
    showToast(`Updated home interior (${nextCustom.layout} style)!`);
  };

  const handleUpgradeClearance = () => {
    const curLv = saveData.megaWorld.clearanceLevel;
    if (curLv >= 4) {
      showToast('Maximum Clearance Card Level 4 already active!');
      return;
    }
    const cost = (curLv + 1) * 4500;
    if (saveData.cash < cost) {
      showToast(`Need ₹${cost.toLocaleString('en-IN')} to acquire Clearance Card Lv.${curLv + 1}.`);
      return;
    }
    const nextLv = (curLv + 1) as 0 | 1 | 2 | 3 | 4;
    soundEngine.playSfx('cash', 1.15);
    persistProgress({
      cash: saveData.cash - cost,
      megaWorld: {
        ...saveData.megaWorld,
        clearanceLevel: nextLv,
      },
    });
    showToast(`Clearance Card upgraded to Level ${nextLv}! Secret facilities unlocked.`);
  };

  const handleBuyFurniture = (furnId: string) => {
    const f = FURNITURE_CATALOG.find((item) => item.id === furnId);
    if (!f || saveData.ownedFurniture.includes(furnId)) return;
    if (saveData.cash < f.price) {
      showToast(`Need ₹${f.price} for ${f.name}.`);
      return;
    }
    const nextFurn = [...saveData.ownedFurniture, furnId];
    soundEngine.playSfx('cash');
    persistProgress({ cash: saveData.cash - f.price, ownedFurniture: nextFurn });
    engineRef.current?.syncOwnedFurniture(nextFurn);
    showToast(`${f.name} placed inside your home!`);
  };

  const handleUpdateAppearance = (patch: Partial<CharacterAppearance>) => {
    const nextApp = { ...saveData.appearance, ...patch };
    persistProgress({ appearance: nextApp }, true);
    engineRef.current?.updatePlayerAppearance(nextApp);
  };

  const handleBuyOrEquipOutfit = (outfitId: string) => {
    const item = OUTFIT_CATALOG.find((o) => o.id === outfitId);
    if (!item) return;
    const owned = saveData.ownedOutfits.includes(outfitId);
    if (!owned) {
      if (saveData.cash < item.price) {
        showToast(`Need ₹${item.price} to buy ${item.name}.`);
        return;
      }
      soundEngine.playSfx('cash');
      const nextApp: CharacterAppearance = {
        ...saveData.appearance,
        outfitId: item.id,
        primaryColor: item.primaryColor,
        secondaryColor: item.secondaryColor,
      };
      persistProgress({
        cash: saveData.cash - item.price,
        ownedOutfits: [...saveData.ownedOutfits, outfitId],
        appearance: nextApp,
      });
      engineRef.current?.updatePlayerAppearance(nextApp);
      showToast(`Bought & equipped ${item.name}!`);
    } else {
      handleUpdateAppearance({
        outfitId: item.id,
        primaryColor: item.primaryColor,
        secondaryColor: item.secondaryColor,
      });
      showToast(`Wearing ${item.name}`);
    }
  };

  const handleBankAction = (kind: 'deposit' | 'withdraw', amount: number) => {
    const res = applyBankTransaction(
      saveData.cash,
      saveData.bankBalance,
      kind,
      amount,
      `Day ${hud.day} · ${formatClock(hud.hour)}`
    );
    if (!res.ok) {
      showToast(res.error || 'Transaction failed.');
      return;
    }
    soundEngine.playSfx('cash');
    persistProgress(
      {
        cash: res.cash,
        bankBalance: res.bankBalance,
        transactions: res.transaction
          ? [res.transaction, ...saveData.transactions.slice(0, 19)]
          : saveData.transactions,
      },
      true
    );
    showToast(kind === 'deposit' ? `Deposited ₹${amount}` : `Withdrew ₹${amount}`);
  };

  const handleMusicAction = (
    action: 'toggle' | 'next' | 'prev' | 'station' | 'volume' | 'upload',
    payload?: number | { name: string; url: string }
  ) => {
    soundEngine.unlock();
    if (action === 'toggle') soundEngine.toggleRadio();
    else if (action === 'next') soundEngine.nextStation();
    else if (action === 'prev') soundEngine.prevStation();
    else if (action === 'station' && typeof payload === 'number') soundEngine.playStation(payload);
    else if (action === 'volume' && typeof payload === 'number') soundEngine.setMusicVolume(payload);
    else if (action === 'upload' && payload && typeof payload === 'object') {
      soundEngine.addCustomTrack(payload.name, payload.url);
      showToast(`Playing custom track: ${payload.name}`);
    }
    setMusicState(soundEngine.getMusicState());
  };

  const handleCompanionAction = (
    companionId: string,
    action: 'toggle_follow' | 'toggle_wait' | 'chat' | 'restaurant' | 'shopping' | 'romance'
  ) => {
    const comp = companions.find((c) => c.id === companionId);
    if (!comp) return;
    if (action === 'toggle_follow') {
      const nextFollow = !comp.following;
      engineRef.current?.setCompanionFollowing(companionId, nextFollow, false);
      setCompanions((prev) =>
        prev.map((c) => (c.id === companionId ? { ...c, following: nextFollow, waiting: false } : c))
      );
      showToast(nextFollow ? `${comp.name} joined you and will ride in your vehicles!` : `${comp.name} headed home.`);
      return;
    }
    if (action === 'toggle_wait') {
      const nextWait = !comp.waiting;
      engineRef.current?.setCompanionFollowing(companionId, true, nextWait);
      setCompanions((prev) =>
        prev.map((c) => (c.id === companionId ? { ...c, waiting: nextWait } : c))
      );
      showToast(nextWait ? `${comp.name} is waiting here.` : `${comp.name} resumed following you.`);
      return;
    }
    if (action === 'restaurant' || action === 'shopping') {
      const cost = action === 'restaurant' ? 200 : 350;
      if (saveData.cash < cost) {
        showToast(`Need ₹${cost} for this outing.`);
        return;
      }
      soundEngine.playSfx('cash');
      const nextAff = Math.min(100, comp.affinity + 15);
      const nextRel = getRelationshipTier(nextAff, comp.relationship === 'Partner');
      setCompanions((prev) =>
        prev.map((c) => (c.id === companionId ? { ...c, affinity: nextAff, relationship: nextRel } : c))
      );
      persistProgress(
        {
          cash: saveData.cash - cost,
          energy: Math.min(100, saveData.energy + 25),
        },
        true
      );
      showToast(
        action === 'restaurant'
          ? `Shared Shahi Dhaba dinner with ${comp.name}! Affinity ${nextAff}%.`
          : `Went shopping at Central Mall with ${comp.name}! Affinity ${nextAff}%.`
      );
      return;
    }
    if (action === 'chat') {
      const line = comp.greetings[Math.floor(Math.random() * comp.greetings.length)];
      const nextAff = Math.min(100, comp.affinity + 8);
      const nextRel = getRelationshipTier(nextAff, comp.relationship === 'Partner');
      setCompanions((prev) =>
        prev.map((c) => (c.id === companionId ? { ...c, affinity: nextAff, relationship: nextRel } : c))
      );
      pushSms(comp.name, line);
      showToast(`${comp.name}: "${line}"`);
      return;
    }
    if (action === 'romance') {
      const nextAff = Math.max(85, comp.affinity);
      setCompanions((prev) =>
        prev.map((c) =>
          c.id === companionId ? { ...c, affinity: nextAff, relationship: 'Partner' } : c
        )
      );
      pushSms(comp.name, 'I would love to be partners and build our life together in Indrapur!');
      showToast(`${comp.name} is now your Partner!`);
    }
  };

  // Interactive NPC / Companion Dialogue Handlers
  const handleDialogueChat = () => {
    if (!activeDialogue) return;
    const pool = PERSONALITY_CHAT_LINES[activeDialogue.personality];
    const line = pool[(activeDialogue.chatsRemembered + 1) % pool.length];
    const nextAff = Math.min(100, activeDialogue.affinity + 8);
    const nextChats = activeDialogue.chatsRemembered + 1;

    if (activeDialogue.kind === 'companion') {
      setCompanions((prev) =>
        prev.map((c) =>
          c.id === activeDialogue.entityId
            ? { ...c, affinity: nextAff, relationship: getRelationshipTier(nextAff, c.relationship === 'Partner') }
            : c
        )
      );
    } else {
      engineRef.current?.updateNpcSocialState(activeDialogue.entityId, {
        affinity: nextAff,
        chatsRemembered: nextChats,
      });
    }
    soundEngine.playSfx('interact');
    setActiveDialogue({
      ...activeDialogue,
      affinity: nextAff,
      chatsRemembered: nextChats,
      currentLine: line,
    });
  };

  const handleDialogueDirections = () => {
    if (!activeDialogue) return;
    const lmId = DIRECTION_LANDMARK_IDS[directionCursorRef.current % DIRECTION_LANDMARK_IDS.length];
    directionCursorRef.current += 1;
    const lm = LANDMARKS.find((l) => l.id === lmId) || LANDMARKS[0];
    engineRef.current?.setWaypoint({ x: lm.x, z: lm.z, label: lm.name });
    soundEngine.playSfx('interact');
    setActiveDialogue({
      ...activeDialogue,
      currentLine: `Head toward ${lm.district} to reach ${lm.name}. I pinned a golden GPS beacon on your minimap!`,
    });
    showToast(`GPS directions set to ${lm.name}`);
  };

  const handleDialogueMakeFriend = () => {
    if (!activeDialogue) return;
    const nextFriends = Array.from(new Set([...saveData.npcFriends, activeDialogue.entityId]));
    const nextAff = Math.max(45, activeDialogue.affinity + 20);
    persistProgress({ npcFriends: nextFriends }, true);
    engineRef.current?.updateNpcSocialState(activeDialogue.entityId, {
      isFriend: true,
      affinity: nextAff,
    });
    soundEngine.playSfx('cash');
    setActiveDialogue({
      ...activeDialogue,
      isFriend: true,
      affinity: nextAff,
      currentLine: `Deal! We are friends now—invite me to follow or hop in your car anytime!`,
    });
    showToast(`${activeDialogue.name} is now your friend!`);
  };

  const handleDialogueToggleFollow = () => {
    if (!activeDialogue) return;
    const nextFollow = !activeDialogue.following;
    if (activeDialogue.kind === 'companion') {
      engineRef.current?.setCompanionFollowing(activeDialogue.entityId, nextFollow, false);
      setCompanions((prev) =>
        prev.map((c) =>
          c.id === activeDialogue.entityId ? { ...c, following: nextFollow, waiting: false } : c
        )
      );
    } else {
      engineRef.current?.updateNpcSocialState(activeDialogue.entityId, {
        following: nextFollow,
        waiting: false,
      });
    }
    setActiveDialogue({
      ...activeDialogue,
      following: nextFollow,
      waiting: false,
      currentLine: nextFollow
        ? 'Lead the way! I will follow you on foot and ride in any vehicle you board.'
        : 'Alright, catching my breath here. Call me whenever you want to roll out again!',
    });
  };

  const handleDialogueToggleWait = () => {
    if (!activeDialogue || !activeDialogue.following) return;
    const nextWait = !activeDialogue.waiting;
    if (activeDialogue.kind === 'companion') {
      engineRef.current?.setCompanionFollowing(activeDialogue.entityId, true, nextWait);
      setCompanions((prev) =>
        prev.map((c) => (c.id === activeDialogue.entityId ? { ...c, waiting: nextWait } : c))
      );
    } else {
      engineRef.current?.updateNpcSocialState(activeDialogue.entityId, { waiting: nextWait });
    }
    setActiveDialogue({
      ...activeDialogue,
      waiting: nextWait,
      currentLine: nextWait ? 'Sure thing, I will wait right here until you get back.' : 'Right behind you again!',
    });
  };

  const handleDialogueOuting = (kind: 'restaurant' | 'shopping') => {
    if (!activeDialogue) return;
    const cost = kind === 'restaurant' ? 200 : 350;
    if (saveData.cash < cost) {
      showToast(`Need ₹${cost} for this outing.`);
      return;
    }
    soundEngine.playSfx('cash');
    const nextAff = Math.min(100, activeDialogue.affinity + 15);
    if (activeDialogue.kind === 'companion') {
      setCompanions((prev) =>
        prev.map((c) =>
          c.id === activeDialogue.entityId
            ? { ...c, affinity: nextAff, relationship: getRelationshipTier(nextAff, c.relationship === 'Partner') }
            : c
        )
      );
    } else {
      engineRef.current?.updateNpcSocialState(activeDialogue.entityId, { affinity: nextAff });
    }
    persistProgress(
      { cash: saveData.cash - cost, energy: Math.min(100, saveData.energy + 25) },
      true
    );
    setActiveDialogue({
      ...activeDialogue,
      affinity: nextAff,
      currentLine:
        kind === 'restaurant'
          ? 'That Shahi Dhaba thali and masala chai hit the spot! Thanks for inviting me.'
          : 'Great time browsing Central Mall & Riverview Galleria together!',
    });
  };

  const handleInteriorAction = (
    action:
      | 'sleep'
      | 'sleep_morning'
      | 'eat'
      | 'tv'
      | 'computer'
      | 'save'
      | 'decorate'
      | 'wardrobe'
      | 'intel'
      | 'exit'
  ) => {
    if (action === 'sleep') {
      const nextHour = (hud.hour + 8) % 24;
      const nextDay = hud.day + (hud.hour + 8 >= 24 ? 1 : 0);
      engineRef.current?.setClock(nextHour, nextDay);
      persistProgress({ hour: nextHour, day: nextDay, energy: 100, health: 100 });
      showToast(`Slept 8 hours. Rested & saved on Day ${nextDay}!`);
    } else if (action === 'sleep_morning') {
      const nextDay = hud.day + (hud.hour >= 7 ? 1 : 0);
      engineRef.current?.setClock(7.0, nextDay);
      persistProgress({ hour: 7.0, day: nextDay, energy: 100, health: 100 });
      showToast(`Good morning, Day ${nextDay} (07:00)! Health & Energy 100%.`);
    } else if (action === 'eat') {
      persistProgress({ energy: 100, health: Math.min(100, saveData.health + 25) }, true);
      showToast('Cooked & enjoyed a hot homemade meal in the Kitchen! Energy 100%.');
    } else if (action === 'tv') {
      const nextIdx = (tvChannelIdx + 1) % HOME_TV_CHANNELS.length;
      setTvChannelIdx(nextIdx);
      const ch = HOME_TV_CHANNELS[nextIdx];
      engineRef.current?.setInteriorTvColor(TV_CHANNEL_SCREEN_HEX[nextIdx] || '#0ea5e9');
      showToast(`TV Ch.${ch.channel} [${ch.name}]: ${ch.headline}`);
    } else if (action === 'computer') {
      setPhoneOpen(true);
      setPhoneApp('intel');
      showToast('Home Terminal online — Intel, Real Estate & Banking ready.');
    } else if (action === 'save') {
      persistProgress({ hour: hud.hour, day: hud.day, weather: hud.weather });
    } else if (action === 'decorate') {
      setPhoneOpen(true);
      setPhoneApp('properties');
    } else if (action === 'wardrobe') {
      setPhoneOpen(true);
      setPhoneApp('wardrobe');
    } else if (action === 'intel') {
      const curSecId = hud.insidePropertyId;
      if (curSecId) {
        const mw = saveDataRef.current.megaWorld;
        const missingDocs = CLASSIFIED_DOCUMENTS.filter(
          (d) => d.locationId === curSecId && !mw.collectedDocuments.includes(d.id)
        );
        if (missingDocs.length > 0) {
          persistProgress(
            {
              cash: saveDataRef.current.cash + missingDocs.length * 1500,
              megaWorld: {
                ...mw,
                collectedDocuments: [...mw.collectedDocuments, ...missingDocs.map((d) => d.id)],
              },
            },
            true
          );
          showToast(`Decrypted "${missingDocs[0].title}"! +₹${(missingDocs.length * 1500).toLocaleString('en-IN')}`);
        }
      }
      setPhoneOpen(true);
      setPhoneApp('intel');
    } else if (action === 'exit') {
      engineRef.current?.exitPropertyInterior();
    }
  };

  const handleMobileInput = useCallback((patch: Partial<MobileInputState>) => {
    engineRef.current?.setMobileInput(patch);
  }, []);

  // --- V3 WEAPON, MEDICAL, TERRITORY, POLITICS & ORGANIZATION HANDLERS ---
  const handleEquipWeapon = useCallback(
    (weaponId: WeaponId) => {
      const owned = saveDataRef.current.weapons.find((w) => w.id === weaponId);
      if (!owned) return;
      persistProgress({ equippedWeapon: weaponId }, true);
      engineRef.current?.syncEquippedWeapon(
        owned.id,
        owned.ammoInClip,
        owned.reserveAmmo,
        owned.upgradeLevel
      );
      const def = WEAPON_CATALOG.find((w) => w.id === weaponId);
      soundEngine.playSfx('interact');
      showToast(`Equipped ${def?.name || weaponId}`);
    },
    [persistProgress, showToast]
  );

  const handleBuyWeapon = (weaponId: WeaponId) => {
    const def = WEAPON_CATALOG.find((w) => w.id === weaponId);
    if (!def || def.isSuperweapon) return;
    if (saveData.weapons.some((w) => w.id === weaponId)) {
      handleEquipWeapon(weaponId);
      return;
    }
    if (saveData.cash < def.price) {
      showToast(`Need ₹${def.price.toLocaleString('en-IN')} cash for ${def.name}.`);
      return;
    }
    const newOwned = {
      id: def.id,
      ammoInClip: def.clipSize,
      reserveAmmo: def.clipSize * 3,
      upgradeLevel: 1,
    };
    soundEngine.playSfx('cash');
    persistProgress({
      cash: saveData.cash - def.price,
      equippedWeapon: def.id,
      weapons: [...saveData.weapons, newOwned],
    });
    engineRef.current?.syncEquippedWeapon(
      newOwned.id,
      newOwned.ammoInClip,
      newOwned.reserveAmmo,
      newOwned.upgradeLevel
    );
    showToast(`Purchased & equipped ${def.name}!`);
  };

  const handleBuyAmmo = (weaponId: WeaponId) => {
    const def = WEAPON_CATALOG.find((w) => w.id === weaponId);
    const owned = saveData.weapons.find((w) => w.id === weaponId);
    if (!def || !owned || def.ammoPrice <= 0) return;
    if (saveData.cash < def.ammoPrice) {
      showToast(`Need ₹${def.ammoPrice} cash for ammo.`);
      return;
    }
    const addAmt = Math.max(2, def.clipSize * 2);
    const nextReserve = owned.reserveAmmo + addAmt;
    soundEngine.playSfx('cash');
    persistProgress(
      {
        cash: saveData.cash - def.ammoPrice,
        weapons: saveData.weapons.map((w) =>
          w.id === weaponId ? { ...w, reserveAmmo: nextReserve } : w
        ),
      },
      true
    );
    if (saveData.equippedWeapon === weaponId) {
      engineRef.current?.syncEquippedWeapon(
        owned.id,
        owned.ammoInClip,
        nextReserve,
        owned.upgradeLevel
      );
    }
    showToast(`Bought +${addAmt} rounds for ${def.name}`);
  };

  const handleUpgradeWeapon = (weaponId: WeaponId) => {
    const def = WEAPON_CATALOG.find((w) => w.id === weaponId);
    const owned = saveData.weapons.find((w) => w.id === weaponId);
    if (!def || !owned || owned.upgradeLevel >= 3) return;
    const cost = Math.max(400, Math.round(def.price * 0.45 * owned.upgradeLevel));
    if (saveData.cash < cost) {
      showToast(`Need ₹${cost.toLocaleString('en-IN')} cash to upgrade.`);
      return;
    }
    const nextLv = owned.upgradeLevel + 1;
    soundEngine.playSfx('cash');
    persistProgress(
      {
        cash: saveData.cash - cost,
        weapons: saveData.weapons.map((w) =>
          w.id === weaponId ? { ...w, upgradeLevel: nextLv } : w
        ),
      },
      true
    );
    if (saveData.equippedWeapon === weaponId) {
      engineRef.current?.syncEquippedWeapon(owned.id, owned.ammoInClip, owned.reserveAmmo, nextLv);
    }
    showToast(`${def.name} upgraded to Level ${nextLv}!`);
  };

  const handleActivateNarmada = () => {
    if (!saveData.narmadaUnlocked) {
      showToast('Complete "Project Narmada Prototype" mission to unlock the Narmada Bomb!');
      return;
    }
    setPhoneOpen(false);
    setWeaponWheelOpen(false);
    engineRef.current?.triggerNarmadaBomb();
  };

  const handleBuyMedicalItem = (
    itemId: 'medkit' | 'kevlar_armor' | 'tactical_helmet' | 'stamina_tonic' | 'protection_upgrade'
  ) => {
    const item = MEDICAL_CATALOG.find((m) => m.id === itemId);
    if (!item) return;
    if (itemId === 'protection_upgrade' && saveData.protectionLevel >= 3) return;
    if (saveData.cash < item.price) {
      showToast(`Need ₹${item.price.toLocaleString('en-IN')} cash for ${item.name}.`);
      return;
    }
    soundEngine.playSfx('cash');
    const patch: Partial<PersistentSaveData> = { cash: saveData.cash - item.price };
    let nextArmor = saveData.armor;
    let nextHelmet = saveData.helmetDurability;

    if (itemId === 'medkit') patch.health = 100;
    else if (itemId === 'kevlar_armor') {
      patch.armor = 100;
      nextArmor = 100;
    } else if (itemId === 'tactical_helmet') {
      patch.helmetDurability = 100;
      nextHelmet = 100;
    } else if (itemId === 'stamina_tonic') patch.energy = 100;
    else if (itemId === 'protection_upgrade') {
      patch.protectionLevel = Math.min(3, saveData.protectionLevel + 1);
    }

    persistProgress(patch, true);
    engineRef.current?.syncPlayerProtection(nextArmor, nextHelmet);
    showToast(`Applied ${item.name}!`);
  };

  const handleCollectTribute = () => {
    const amount = computeTerritoryTribute(saveData.territories, saveData.politics.taxDiscountActive);
    if (amount <= 0) {
      showToast('Control at least one Indrapur district to collect tribute.');
      return;
    }
    soundEngine.playSfx('cash');
    persistProgress(
      {
        cash: saveData.cash + amount,
        transactions: [
          {
            id: `tx_trib_${Date.now()}`,
            label: `${saveData.organizationName} Territory Tribute`,
            amount,
            type: 'credit',
            timeStr: `Day ${hud.day} · ${formatClock(hud.hour)}`,
          },
          ...saveData.transactions.slice(0, 19),
        ],
      },
      true
    );
    showToast(`Collected ₹${amount.toLocaleString('en-IN')} territory tribute!`);
  };

  const handleUpgradeTerritorySecurity = (territoryId: string) => {
    const t = saveData.territories.find((d) => d.id === territoryId);
    if (!t || t.owner !== 'player' || t.securityLevel >= 3) return;
    if (saveData.cash < 2000) {
      showToast('Need ₹2,000 cash to upgrade district security.');
      return;
    }
    soundEngine.playSfx('cash');
    persistProgress(
      {
        cash: saveData.cash - 2000,
        territories: saveData.territories.map((d) =>
          d.id === territoryId
            ? { ...d, securityLevel: d.securityLevel + 1, influence: Math.min(100, d.influence + 10) }
            : d
        ),
      },
      true
    );
    showToast(`${t.name} security upgraded to Lv ${t.securityLevel + 1}!`);
  };

  const handleSetTerritoryHq = (territoryId: string) => {
    const t = saveData.territories.find((d) => d.id === territoryId);
    if (!t || t.owner !== 'player' || t.hasHq) return;
    if (saveData.cash < 3500) {
      showToast('Need ₹3,500 cash to establish a District HQ.');
      return;
    }
    soundEngine.playSfx('cash');
    persistProgress(
      {
        cash: saveData.cash - 3500,
        territories: saveData.territories.map((d) => ({ ...d, hasHq: d.id === territoryId })),
      },
      true
    );
    showToast(`Moved ${saveData.organizationName} HQ to ${t.name}!`);
  };

  const handleLaunchDistrictTakeover = (territoryId: string) => {
    const t = saveData.territories.find((d) => d.id === territoryId);
    if (!t) return;
    const presetMission = MISSION_CATALOG.find((m) => m.targetDistrictId === territoryId);
    if (presetMission) {
      handleStartMission(presetMission.id);
      return;
    }
    // Dynamic takeover mission for any of the 8 districts
    setActiveJob(null);
    engineRef.current?.setActiveJob(null);
    const dynamicState: ActiveMissionState = {
      missionId: `dyn_takeover_${t.id}`,
      kind: 'territory_takeover',
      title: `Takeover: ${t.name}`,
      reward: 3200,
      checkpointIdx: 0,
      totalCheckpoints: 1,
      targetX: t.centerX,
      targetZ: t.centerZ,
      targetLabel: `Clear ${t.rivalName} & Claim ${t.name}`,
      timeRemainingSec: null,
      requireEvadePolice: false,
      companionBonus: false,
    };
    engineRef.current?.spawnMissionHostiles(t.centerX, t.centerZ, 3, false);
    engineRef.current?.setWantedStars(2);
    // Transfer district immediately once player clears checkpoint or visits district center
    persistProgress(
      {
        territories: saveData.territories.map((d) =>
          d.id === territoryId ? { ...d, owner: 'player', influence: 75 } : d
        ),
      },
      true
    );
    setActiveMission(dynamicState);
    engineRef.current?.setActiveMission(dynamicState);
    setPhoneOpen(false);
    showToast(`Takeover launched in ${t.name}! Head to the golden beacon & defeat ${t.rivalName}.`);
  };

  const handleSelectParty = (party: string) => {
    persistProgress({ politics: { ...saveData.politics, playerParty: party } }, true);
    showToast(`Joined ${party}!`);
  };

  const handleCreatePoliticalParty = (name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    const regCost = saveData.politics.playerIsMayor ? 0 : 1500;
    if (saveData.cash < regCost) {
      showToast(`Need ₹${regCost.toLocaleString('en-IN')} to register a political party.`);
      return;
    }
    soundEngine.playSfx('cash');
    persistProgress(
      {
        cash: saveData.cash - regCost,
        politics: {
          ...saveData.politics,
          playerParty: trimmed,
          politicalInfluence: Math.min(100, saveData.politics.politicalInfluence + 8),
        },
      },
      true
    );
    showToast(`Founded political party "${trimmed}"! (+8% Influence)`);
  };

  const handleGivePublicSpeech = () => {
    soundEngine.playSfx('interact');
    const nextRep = Math.min(100, saveData.politics.publicReputation + 6);
    const nextInf = Math.min(100, saveData.politics.politicalInfluence + 5);
    const nextWorld: DynamicWorldState = {
      ...saveData.worldSim,
      speechesGiven: saveData.worldSim.speechesGiven + 1,
    };
    persistProgress(
      {
        politics: {
          ...saveData.politics,
          publicReputation: nextRep,
          politicalInfluence: nextInf,
        },
        worldSim: nextWorld,
      },
      true
    );
    showToast(`Delivered public speech in ${hud.district}! Rep +6%, Influence +5%.`);
  };

  const handleCampaignDistrict = () => {
    soundEngine.playSfx('interact');
    const districtName = hud.district || 'Rajwada Chowk';
    const isNew = !saveData.worldSim.districtsCampaigned.includes(districtName);
    const nextCampaigned = isNew
      ? [...saveData.worldSim.districtsCampaigned, districtName]
      : saveData.worldSim.districtsCampaigned;
    const nextWorld: DynamicWorldState = {
      ...saveData.worldSim,
      districtsCampaigned: nextCampaigned,
    };
    persistProgress(
      {
        politics: {
          ...saveData.politics,
          publicReputation: Math.min(100, saveData.politics.publicReputation + (isNew ? 7 : 3)),
          politicalInfluence: Math.min(100, saveData.politics.politicalInfluence + (isNew ? 8 : 3)),
        },
        worldSim: nextWorld,
      },
      true
    );
    showToast(
      isNew
        ? `Campaigned in ${districtName}! Voters rallied (+7% Rep, +8% Inf).`
        : `Revisited ${districtName} voters (+3% Rep & Inf).`
    );
  };

  const handleUpdateBudget = (
    key: keyof DynamicWorldState['budgetAllocation'],
    delta: number
  ) => {
    const curVal = saveData.worldSim.budgetAllocation[key];
    const nextVal = Math.max(5, Math.min(60, curVal + delta));
    const nextWorld: DynamicWorldState = {
      ...saveData.worldSim,
      budgetAllocation: {
        ...saveData.worldSim.budgetAllocation,
        [key]: nextVal,
      },
    };
    persistProgress({ worldSim: nextWorld }, true);
    showToast(`Public ${key} budget set to ${nextVal}%`);
  };

  const handleFundConstruction = (projectId: string) => {
    const proj = saveData.worldSim.constructionProjects.find((p) => p.id === projectId);
    if (!proj || proj.status === 'completed') return;

    const isBoost = proj.status === 'building';
    const cost = isBoost ? 2500 : proj.cost;
    const fromTreasury = Math.min(saveData.worldSim.publicBudget, cost);
    const fromCash = cost - fromTreasury;
    if (saveData.cash < fromCash) {
      showToast(`Need ₹${fromCash.toLocaleString('en-IN')} cash (+ treasury) to fund ${proj.name}.`);
      return;
    }

    const nextProgress = isBoost ? Math.min(100, proj.progress + 35) : Math.max(25, proj.progress);
    const completedNow = nextProgress >= 100;
    const nextProjects = saveData.worldSim.constructionProjects.map((p) =>
      p.id === projectId
        ? {
            ...p,
            progress: nextProgress,
            status: (completedNow ? 'completed' : 'building') as 'planned' | 'building' | 'completed',
          }
        : p
    );

    const nextWorld: DynamicWorldState = {
      ...saveData.worldSim,
      publicBudget: saveData.worldSim.publicBudget - fromTreasury,
      cityDevelopmentIndex: Math.min(
        100,
        saveData.worldSim.cityDevelopmentIndex + (completedNow ? 9 : 3)
      ),
      constructionProjects: nextProjects,
    };

    soundEngine.playSfx('cash');
    persistProgress(
      {
        cash: saveData.cash - fromCash,
        politics: {
          ...saveData.politics,
          publicReputation: Math.min(
            100,
            saveData.politics.publicReputation + (completedNow ? proj.reputationBoost : 4)
          ),
        },
        worldSim: nextWorld,
      },
      true
    );
    showToast(
      completedNow
        ? `3D Landmark Built: ${proj.name}! Visible across Indrapur.`
        : `Construction funded for ${proj.name} (${nextProgress}%)!`
    );
  };

  const handleBusinessEmpireAction = (
    businessId: string,
    action: 'buy' | 'expand' | 'hire' | 'fire'
  ) => {
    const biz = saveData.worldSim.businesses.find((b) => b.id === businessId);
    if (!biz) return;

    if (action === 'buy') {
      if (biz.owned) return;
      if (saveData.cash < biz.purchaseCost) {
        showToast(`Need ₹${biz.purchaseCost.toLocaleString('en-IN')} cash to acquire ${biz.name}.`);
        return;
      }
      soundEngine.playSfx('cash');
      const nextWorld: DynamicWorldState = {
        ...saveData.worldSim,
        businesses: saveData.worldSim.businesses.map((b) =>
          b.id === businessId ? { ...b, owned: true } : b
        ),
      };
      persistProgress(
        {
          cash: saveData.cash - biz.purchaseCost,
          worldSim: nextWorld,
          transactions: [
            {
              id: `tx_ent_${Date.now()}`,
              label: `Acquired ${biz.name}`,
              amount: biz.purchaseCost,
              type: 'debit',
              timeStr: `Day ${hud.day} · ${formatClock(hud.hour)}`,
            },
            ...saveData.transactions.slice(0, 19),
          ],
        },
        true
      );
      showToast(`Acquired ${biz.name}! Hourly profits will deposit to your bank.`);
      return;
    }

    if (!biz.owned) return;

    if (action === 'expand') {
      if (biz.level >= 5) return;
      const cost = Math.round(biz.purchaseCost * 0.45 * biz.level);
      if (saveData.cash < cost) {
        showToast(`Need ₹${cost.toLocaleString('en-IN')} cash to expand ${biz.name}.`);
        return;
      }
      soundEngine.playSfx('cash');
      const nextWorld: DynamicWorldState = {
        ...saveData.worldSim,
        businesses: saveData.worldSim.businesses.map((b) =>
          b.id === businessId
            ? { ...b, level: b.level + 1, marketShare: Math.min(95, b.marketShare + 7) }
            : b
        ),
      };
      persistProgress({ cash: saveData.cash - cost, worldSim: nextWorld }, true);
      showToast(`${biz.name} expanded to Level ${biz.level + 1}! Market share +7%.`);
    } else if (action === 'hire') {
      if (biz.employees >= biz.maxEmployees) return;
      if (saveData.cash < 400) {
        showToast('Need ₹400 onboarding fee to hire staff.');
        return;
      }
      soundEngine.playSfx('cash');
      const nextWorld: DynamicWorldState = {
        ...saveData.worldSim,
        businesses: saveData.worldSim.businesses.map((b) =>
          b.id === businessId ? { ...b, employees: b.employees + 1 } : b
        ),
      };
      persistProgress({ cash: saveData.cash - 400, worldSim: nextWorld }, true);
      showToast(`Hired staff at ${biz.name} (${biz.employees + 1}/${biz.maxEmployees}).`);
    } else if (action === 'fire') {
      if (biz.employees <= 1) return;
      const nextWorld: DynamicWorldState = {
        ...saveData.worldSim,
        businesses: saveData.worldSim.businesses.map((b) =>
          b.id === businessId ? { ...b, employees: b.employees - 1 } : b
        ),
      };
      persistProgress({ worldSim: nextWorld }, true);
      showToast(`Reduced staff at ${biz.name} (${biz.employees - 1}/${biz.maxEmployees}).`);
    }
  };

  const handleRunElection = () => {
    if (saveData.cash < 3000) {
      showToast('Need ₹3,000 campaign budget to contest the Indrapur Election.');
      return;
    }
    const res = computeElectionOutcome(
      saveData.politics.politicalInfluence,
      saveData.politics.publicReputation,
      saveData.politics.councilSeats,
      3000
    );
    soundEngine.playSfx('cash');
    const nextSeats = Math.min(12, saveData.politics.councilSeats + res.seatsGained);
    const nextPolitics = {
      ...saveData.politics,
      councilSeats: nextSeats,
      politicalInfluence: Math.min(100, saveData.politics.politicalInfluence + (res.won ? 18 : 10)),
      publicReputation: Math.min(100, saveData.politics.publicReputation + (res.won ? 12 : 6)),
      mayorName: res.won ? 'Mayor (You)' : saveData.politics.mayorName,
      playerIsMayor: res.won ? true : saveData.politics.playerIsMayor,
      rulingParty: res.won ? saveData.politics.playerParty : saveData.politics.rulingParty,
      electionsWon: saveData.politics.electionsWon + (res.won ? 1 : 0),
    };
    persistProgress({ cash: saveData.cash - 3000, politics: nextPolitics }, true);
    showToast(
      res.won
        ? `Election Victory (${res.voteShare}% vote)! You are now Mayor of Indrapur!`
        : `Campaign gained +${res.seatsGained} seat (${res.voteShare}% vote). Build Influence & run again!`
    );
  };

  const handlePoliticalPolicy = (policy: 'tax_cut' | 'patrol_surge' | 'festival' | 'fund_rebuild') => {
    if (policy === 'tax_cut') {
      persistProgress(
        {
          politics: {
            ...saveData.politics,
            taxDiscountActive: !saveData.politics.taxDiscountActive,
          },
        },
        true
      );
      showToast(
        !saveData.politics.taxDiscountActive
          ? 'Business Tax Cut enacted! +25% Territory Tribute.'
          : 'Standard business tax rate restored.'
      );
    } else if (policy === 'patrol_surge') {
      if (saveData.cash < 1200) {
        showToast('Need ₹1,200 civic grant for Police Commissioner.');
        return;
      }
      soundEngine.playSfx('cash');
      persistProgress(
        {
          cash: saveData.cash - 1200,
          politics: {
            ...saveData.politics,
            patrolSurgeActive: true,
            policeCommissionerOpinion: Math.min(100, saveData.politics.policeCommissionerOpinion + 15),
          },
        },
        true
      );
      showToast('Police Commissioner Opinion boosted! Bail discounts active.');
    } else if (policy === 'festival') {
      if (saveData.cash < 1500) {
        showToast('Need ₹1,500 to sponsor Indrapur Utsav Festival.');
        return;
      }
      soundEngine.playSfx('cash');
      persistProgress(
        {
          cash: saveData.cash - 1500,
          politics: {
            ...saveData.politics,
            festivalActive: true,
            publicReputation: Math.min(100, saveData.politics.publicReputation + 15),
          },
        },
        true
      );
      showToast('Indrapur Utsav sponsored! Public Reputation +15%.');
    } else if (policy === 'fund_rebuild') {
      engineRef.current?.rebuildAllDestroyedStructures();
      persistProgress(
        {
          destruction: {
            ...saveData.destruction,
            buildingsCollapsed: 0,
            vehiclesWrecked: 0,
            cityDamagePercent: 0,
            needsRebuild: false,
            activeBlackoutSec: 0,
          },
          politics: {
            ...saveData.politics,
            publicReputation: Math.min(100, saveData.politics.publicReputation + 10),
          },
        },
        true
      );
      showToast('Civic engineers restored all Indrapur structures!');
    }
  };

  const handleRenameOrg = (name: string) => {
    persistProgress({ organizationName: name }, true);
    showToast(`Organization renamed to "${name}"`);
  };

  const handleChangeMemberRole = (memberId: string, role: OrgMemberRole) => {
    persistProgress(
      {
        orgMembers: saveData.orgMembers.map((m) => (m.id === memberId ? { ...m, role } : m)),
      },
      true
    );
    showToast(`Updated role to ${role}`);
  };

  const handleDispatchOrgOp = () => {
    const payout = 1200 + saveData.orgMembers.length * 250;
    soundEngine.playSfx('cash');
    persistProgress(
      {
        cash: saveData.cash + payout,
        politics: {
          ...saveData.politics,
          politicalInfluence: Math.min(100, saveData.politics.politicalInfluence + 5),
        },
      },
      true
    );
    showToast(`${saveData.organizationName} op succeeded! +₹${payout.toLocaleString('en-IN')}`);
  };

  const handleRecruitCompanionToOrg = (companionId: string) => {
    const comp = companions.find((c) => c.id === companionId);
    if (!comp || saveData.orgMembers.some((m) => m.id === companionId)) return;
    if (saveData.cash < 1000) {
      showToast('Need ₹1,000 signing bonus to recruit partner.');
      return;
    }
    soundEngine.playSfx('cash');
    persistProgress(
      {
        cash: saveData.cash - 1000,
        orgMembers: [
          ...saveData.orgMembers,
          {
            id: comp.id,
            name: comp.name,
            role: 'Enforcer',
            loyalty: Math.max(70, comp.affinity + 25),
            onMission: false,
            assignedDistrictId: 'terr_rajwada',
          },
        ],
      },
      true
    );
    showToast(`${comp.name} recruited into ${saveData.organizationName}!`);
  };

  const unreadCount = saveData.messages.filter((m) => !m.read).length;

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#120d0a]">
      {/* Isolated WebGL Canvas Container */}
      <div ref={mountRef} className="fixed inset-0 z-0" />

      {/* Title Screen */}
      {screenState === 'title' && (
        <TitleScreen
          hasSavedGame={hasExistingSaveRef.current}
          savedDay={saveData.day}
          savedCash={saveData.cash}
          graphics={saveData.graphics}
          onSelectGraphics={handleSelectGraphics}
          onStartGame={handleStartGame}
        />
      )}

      {/* Active Gameplay HUD */}
      {screenState === 'playing' && (
        <div
          data-testid="live-telemetry-anchor"
          data-x={Math.round(hud.playerX * 10) / 10}
          data-y={Math.round(hud.playerY * 10) / 10}
          data-z={Math.round(hud.playerZ * 10) / 10}
          data-health={Math.round(saveData.health)}
          data-stamina={Math.round(hud.stamina)}
          data-floor={hud.currentFloor}
          data-rooftop={hud.onRooftop ? '1' : '0'}
          data-space-phase={hud.spacePhase}
          data-space-loc={hud.spaceLocation}
          data-chunks={hud.activeChunks}
          data-wanted={hud.wantedLevel}
          data-sitting={hud.isSitting ? '1' : '0'}
          data-blocking={hud.isBlocking ? '1' : '0'}
          data-dodging={hud.isDodging ? '1' : '0'}
          data-weapon={hud.equippedWeapon}
          data-in-vehicle={hud.inVehicle ? '1' : '0'}
          data-vehicle-category={hud.vehicleCategory || 'none'}
          data-speed={hud.speedKmh}
          data-ambulance={hud.ambulanceActive ? '1' : '0'}
          data-climbing={hud.isClimbing ? '1' : '0'}
          data-slope={hud.terrainSlopeDeg}
          data-ocean-region={hud.oceanRegionId}
          data-island={hud.currentIslandName || 'none'}
          data-active-islands={hud.activeIslandCount}
        >
          <GameHUD
            hud={hud}
            cash={saveData.cash}
            bankBalance={saveData.bankBalance}
            health={saveData.health}
            armor={saveData.armor}
            helmetDurability={saveData.helmetDurability}
            energy={saveData.energy}
            activeJob={activeJob}
            activeMission={activeMission}
            completedMissionsCount={Math.max(saveData.completedMissions, saveData.completedMissionIds.length)}
            muted={muted}
            unreadMessages={unreadCount}
            toast={toast}
            onOpenPhone={() => {
              setActiveDialogue(null);
              setWeaponWheelOpen(false);
              setFullMapOpen(false);
              setSpaceNavOpen(false);
              setMissionHubOpen(false);
              setPhoneOpen(true);
              setSaveData((prev) => ({
                ...prev,
                messages: prev.messages.map((m) => ({ ...m, read: true })),
              }));
            }}
            onOpenMap={() => {
              setActiveDialogue(null);
              setWeaponWheelOpen(false);
              setPhoneOpen(false);
              setSpaceNavOpen(false);
              setMissionHubOpen(false);
              setFullMapOpen(true);
            }}
            onOpenSpaceNav={() => {
              setActiveDialogue(null);
              setWeaponWheelOpen(false);
              setPhoneOpen(false);
              setFullMapOpen(false);
              setMissionHubOpen(false);
              setSpaceNavOpen(true);
            }}
            onOpenMissionHub={() => {
              setActiveDialogue(null);
              setWeaponWheelOpen(false);
              setPhoneOpen(false);
              setFullMapOpen(false);
              setSpaceNavOpen(false);
              setMissionHubOpen(true);
            }}
            onOpenWeaponWheel={() => {
              setActiveDialogue(null);
              setPhoneOpen(false);
              setFullMapOpen(false);
              setSpaceNavOpen(false);
              setMissionHubOpen(false);
              setWeaponWheelOpen(true);
            }}
            onCycleCamera={() => engineRef.current?.cycleCameraMode()}
            onToggleMute={() => {
              const m = soundEngine.toggleMute();
              setMuted(m);
              setMusicState(soundEngine.getMusicState());
            }}
            onPause={() => setScreenState('paused')}
            onMobileInput={handleMobileInput}
            onJump={() => engineRef.current?.triggerJump()}
            onToggleSit={() => engineRef.current?.toggleSit()}
            onInteract={() => engineRef.current?.triggerPrimaryInteract()}
            onToggleVehicle={() => engineRef.current?.triggerVehicleToggle()}
            onHorn={() => engineRef.current?.triggerHorn()}
            onRecoverSunkVehicle={() => engineRef.current?.recoverSunkVehicle()}
            onPrimaryAttack={() => engineRef.current?.triggerPrimaryAttack()}
            onKick={() => engineRef.current?.triggerKick()}
            onBlockChange={(blocking) => engineRef.current?.setBlocking(blocking)}
            onDodge={() => engineRef.current?.triggerDodge()}
            onReload={() => engineRef.current?.triggerReload()}
            onInteriorAction={handleInteriorAction}
            activeTvChannelLabel={tvChannelIdx >= 0 ? HOME_TV_CHANNELS[tvChannelIdx]?.name : null}
            onUseElevator={(fl) => engineRef.current?.useInteriorElevator(fl)}
            onToggleInteriorDoor={() => engineRef.current?.toggleInteriorDoor()}
            onLaunchRocket={() => engineRef.current?.startRocketLaunch()}
            onToggleMoonWalk={() => engineRef.current?.toggleMoonWalk()}
            onReturnToEarth={() => engineRef.current?.returnToEarth()}
            onDockBoat={() => engineRef.current?.dockAtNearestPort()}
            onEnterShipInterior={() => engineRef.current?.enterCurrentShipInterior()}
          />
        </div>
      )}

      {/* Full-Screen 10x Indrapur Pradesh & 5x Ocean Regions Mega-Atlas */}
      {screenState === 'playing' && fullMapOpen && (
        <FullMapModal
          hud={hud}
          ownedProperties={saveData.ownedProperties}
          megaProgress={saveData.megaWorld}
          onSetWaypoint={(x, z, label, fastTravel) => {
            if (fastTravel) {
              engineRef.current?.teleportPlayer(x, z);
              showToast(`Fast-traveled to ${label}`);
            } else {
              engineRef.current?.setWaypoint({ x, z, label });
              showToast(`GPS Beacon set to ${label}`);
            }
          }}
          onOpenSpaceNav={() => setSpaceNavOpen(true)}
          onClose={() => setFullMapOpen(false)}
        />
      )}

      {/* ISRA Space Exploration & Orbital Navigation Control */}
      {screenState === 'playing' && spaceNavOpen && (
        <SpaceNavModal
          hud={hud}
          cash={saveData.cash}
          spacecraftUnlocked={saveData.spacecraftUnlocked}
          completedSpaceMissions={saveData.completedSpaceMissions}
          onUnlockSpacecraft={handleUnlockSpacecraft}
          onFastTravelSpaceport={() => {
            engineRef.current?.teleportPlayer(SPACEPORT_POS.x + 8, SPACEPORT_POS.z + 18);
            showToast('Arrived at ISRA Vikram Spaceport Launchpad!');
          }}
          onLaunchRocket={() => engineRef.current?.startRocketLaunch()}
          onTravelDestination={(dest: SpaceLocationId) => engineRef.current?.travelToSpaceDestination(dest)}
          onRefuelSpacecraft={() => engineRef.current?.refuelSpacecraft()}
          onReturnToEarth={() => engineRef.current?.returnToEarth()}
          onClose={() => setSpaceNavOpen(false)}
        />
      )}

      {/* 210-Mission Command Center (200 Core + 10 Alien/Moon/Secret) [J] */}
      {screenState === 'playing' && missionHubOpen && (
        <MissionHubModal
          activeMission={activeMission}
          activeMissionDistMeters={hud.activeMissionDistMeters}
          completedMissionIds={saveData.completedMissionIds}
          missionHistory={saveData.missionHistory}
          clearanceLevel={saveData.megaWorld.clearanceLevel}
          onStartMission={handleStartMission}
          onCancelMission={handleCancelMission}
          onClose={() => setMissionHubOpen(false)}
        />
      )}

      {/* Cinematic Story Cutscene Viewer */}
      {screenState === 'playing' && activeCutscene && (
        <StoryCutsceneModal
          title={activeCutscene.title}
          subtitle={activeCutscene.subtitle}
          slides={activeCutscene.slides}
          onFinish={() => setActiveCutscene(null)}
        />
      )}

      {/* GTA-Style 13-Weapon Inventory & Selector [Q] */}
      {screenState === 'playing' && weaponWheelOpen && !phoneOpen && (
        <WeaponWheelModal
          equippedWeapon={saveData.equippedWeapon}
          ownedWeapons={saveData.weapons}
          narmadaUnlocked={saveData.narmadaUnlocked}
          onSelectWeapon={handleEquipWeapon}
          onActivateNarmada={handleActivateNarmada}
          onLaunchNarmadaUnlockMission={() => handleStartMission('miss_narmada_unlock')}
          onOpenWeaponShop={() => {
            setWeaponWheelOpen(false);
            setPhoneApp('weapons');
            setPhoneOpen(true);
          }}
          onClose={() => setWeaponWheelOpen(false)}
        />
      )}

      {/* Fictional Narmada Bomb Aftermath Statistics Modal */}
      {screenState === 'playing' && narmadaStatsModal && (
        <NarmadaStatsModal
          stats={narmadaStatsModal}
          onStartRebuildMission={() => {
            setNarmadaStatsModal(null);
            handleStartMission('miss_city_rebuild');
          }}
          onInstantRebuild={() => {
            setNarmadaStatsModal(null);
            handlePoliticalPolicy('fund_rebuild');
          }}
          onContinue={() => setNarmadaStatsModal(null)}
        />
      )}

      {/* Interactive NPC / Companion Dialogue Modal */}
      {screenState === 'playing' && activeDialogue && !phoneOpen && (
        <DialogueModal
          dialogue={activeDialogue}
          onChat={handleDialogueChat}
          onAskDirections={handleDialogueDirections}
          onMakeFriend={handleDialogueMakeFriend}
          onToggleFollow={handleDialogueToggleFollow}
          onToggleWait={handleDialogueToggleWait}
          onOuting={handleDialogueOuting}
          onClose={() => setActiveDialogue(null)}
        />
      )}

      {/* Interactive In-Game Smartphone */}
      {screenState === 'playing' && phoneOpen && (
        <SmartphoneModal
          openApp={phoneApp}
          onSelectApp={setPhoneApp}
          onClose={() => setPhoneOpen(false)}
          hour={hud.hour}
          day={hud.day}
          cash={saveData.cash}
          bankBalance={saveData.bankBalance}
          transactions={saveData.transactions}
          messages={saveData.messages}
          activeJob={activeJob}
          activeMission={activeMission}
          completedMissions={saveData.completedMissions}
          completedMissionIds={saveData.completedMissionIds}
          ownedBusinesses={saveData.ownedBusinesses}
          ownedVehicles={saveData.ownedVehicles}
          ownedProperties={saveData.ownedProperties}
          ownedFurniture={saveData.ownedFurniture}
          appearance={saveData.appearance}
          ownedOutfits={saveData.ownedOutfits}
          savedOutfits={saveData.savedOutfits}
          companions={companions}
          photos={photos}
          musicState={musicState}
          health={saveData.health}
          armor={saveData.armor}
          helmetDurability={saveData.helmetDurability}
          protectionLevel={saveData.protectionLevel}
          equippedWeapon={saveData.equippedWeapon}
          weapons={saveData.weapons}
          narmadaUnlocked={saveData.narmadaUnlocked}
          organizationName={saveData.organizationName}
          orgMembers={saveData.orgMembers}
          territories={saveData.territories}
          politics={saveData.politics}
          destruction={saveData.destruction}
          worldSim={saveData.worldSim}
          megaWorld={saveData.megaWorld}
          onSetWaypoint={(x, z, label, fastTravel) => {
            if (fastTravel) {
              engineRef.current?.teleportPlayer(x, z);
              showToast(`Arrived at ${label}`);
            } else {
              engineRef.current?.setWaypoint({ x, z, label });
              showToast(`GPS Beacon set to ${label}`);
            }
            setPhoneOpen(false);
          }}
          onAcceptJob={handleAcceptJob}
          onCancelJob={() => {
            setActiveJob(null);
            engineRef.current?.setActiveJob(null);
            showToast('Job cancelled.');
          }}
          onStartMission={handleStartMission}
          onCancelMission={handleCancelMission}
          onOpenMissionHub={() => setMissionHubOpen(true)}
          onBuyBusiness={handleBuyBusiness}
          onCollectSalary={handleCollectSalary}
          onBuyVehicle={handleBuyVehicle}
          onRecolorVehicle={handleRecolorVehicle}
          onSummonVehicle={handleSummonVehicle}
          onToggleGarage={(vehId) => {
            persistProgress(
              {
                ownedVehicles: saveData.ownedVehicles.map((v) =>
                  v.id === vehId ? { ...v, storedInGarage: !v.storedInGarage } : v
                ),
              },
              true
            );
          }}
          onBuyProperty={handleBuyProperty}
          onSellProperty={handleSellProperty}
          onToggleLeaseProperty={handleToggleLeaseProperty}
          onCustomizeProperty={handleCustomizeProperty}
          onEnterProperty={(propId) => {
            const custom = saveData.megaWorld.propertyCustomizations[propId];
            engineRef.current?.syncOwnedFurniture(saveData.ownedFurniture);
            engineRef.current?.enterPropertyInterior(propId, custom?.wallColor, custom?.layout);
            setPhoneOpen(false);
          }}
          onBuyFurniture={handleBuyFurniture}
          onUpgradeClearance={handleUpgradeClearance}
          onUpdateAppearance={handleUpdateAppearance}
          onBuyOrEquipOutfit={handleBuyOrEquipOutfit}
          onSaveOutfitPreset={(name) => {
            const preset: SavedOutfit = {
              id: `outfit_${Date.now()}`,
              name,
              appearance: { ...saveData.appearance },
            };
            persistProgress({ savedOutfits: [...saveData.savedOutfits, preset] });
            showToast(`Saved outfit "${name}"!`);
          }}
          onLoadOutfitPreset={(preset) => {
            handleUpdateAppearance(preset.appearance);
            showToast(`Equipped "${preset.name}"!`);
          }}
          onBankAction={handleBankAction}
          onMusicAction={handleMusicAction}
          onCompanionAction={handleCompanionAction}
          onCapturePhoto={() => {
            const dataUrl = engineRef.current?.takePhotoDataUrl();
            if (!dataUrl) return;
            const photo: GalleryPhoto = {
              id: `photo_${Date.now()}`,
              dataUrl,
              caption: hud.district,
              timeStr: `Day ${hud.day} · ${formatClock(hud.hour)}`,
            };
            setPhotos((prev) => [photo, ...prev.slice(0, 11)]);
            setPhoneApp('gallery');
            showToast('Photo saved to Gallery!');
          }}
          onDeletePhoto={(id) => setPhotos((prev) => prev.filter((p) => p.id !== id))}
          onBuyWeapon={handleBuyWeapon}
          onBuyAmmo={handleBuyAmmo}
          onUpgradeWeapon={handleUpgradeWeapon}
          onEquipWeapon={handleEquipWeapon}
          onActivateNarmada={handleActivateNarmada}
          onBuyMedicalItem={handleBuyMedicalItem}
          onCollectTribute={handleCollectTribute}
          onUpgradeTerritorySecurity={handleUpgradeTerritorySecurity}
          onSetTerritoryHq={handleSetTerritoryHq}
          onLaunchDistrictTakeover={handleLaunchDistrictTakeover}
          onSelectParty={handleSelectParty}
          onCreatePoliticalParty={handleCreatePoliticalParty}
          onGivePublicSpeech={handleGivePublicSpeech}
          onCampaignDistrict={handleCampaignDistrict}
          onUpdateBudget={handleUpdateBudget}
          onFundConstruction={handleFundConstruction}
          onBusinessEmpireAction={handleBusinessEmpireAction}
          onRunElection={handleRunElection}
          onPoliticalPolicy={handlePoliticalPolicy}
          onRenameOrg={handleRenameOrg}
          onChangeMemberRole={handleChangeMemberRole}
          onDispatchOrgOp={handleDispatchOrgOp}
          onRecruitCompanionToOrg={handleRecruitCompanionToOrg}
          onOpenFullMap={() => setFullMapOpen(true)}
          onOpenSpaceNav={() => setSpaceNavOpen(true)}
        />
      )}

      {/* Pause Menu */}
      {screenState === 'paused' && (
        <PauseModal
          graphics={saveData.graphics}
          pedestrianDensity={saveData.pedestrianDensity}
          weather={hud.weather}
          hour={hud.hour}
          day={hud.day}
          cash={saveData.cash}
          completedJobs={saveData.completedJobs}
          completedMissions={saveData.completedMissions}
          buildingsCollapsed={hud.buildingsCollapsed}
          onResume={() => setScreenState('playing')}
          onSelectGraphics={handleSelectGraphics}
          onSelectPedestrianDensity={handleSelectPedestrianDensity}
          onSelectWeather={(w: WeatherType) => {
            engineRef.current?.setWeather(w);
            persistProgress({ weather: w }, true);
          }}
          onSkipTime={(delta) => {
            const nextH = (hud.hour + delta) % 24;
            const nextD = hud.day + (hud.hour + delta >= 24 ? 1 : 0);
            engineRef.current?.setClock(nextH, nextD);
            persistProgress({ hour: nextH, day: nextD }, true);
          }}
          onSaveGame={() => {
            persistProgress({
              hour: hud.hour,
              day: hud.day,
              weather: hud.weather,
              companions: companions.map((c) => ({
                id: c.id,
                affinity: c.affinity,
                relationship: c.relationship,
              })),
            });
          }}
          onTriggerPoliceDrill={() => {
            engineRef.current?.raiseWantedTestOffense();
            setScreenState('playing');
            showToast('Kotwali Patrol Alert! Evade or visit Police Thana.');
          }}
          onRebuildCity={() => {
            handlePoliticalPolicy('fund_rebuild');
            setScreenState('playing');
          }}
          onOpenQaDiagnostics={() => {
            setQaRepairStatus(null);
            setQaReport(engineRef.current?.runLiveQaDiagnostics() || null);
          }}
          onQuitToTitle={() => {
            persistProgress({ hour: hud.hour, day: hud.day, weather: hud.weather }, true);
            setPhoneOpen(false);
            setWeaponWheelOpen(false);
            setActiveDialogue(null);
            setQaReport(null);
            setScreenState('title');
          }}
        />
      )}

      {/* Automated Engine QA & Bug Diagnostic Panel (F9 or Pause Menu) */}
      {qaReport && (
        <QaDiagnosticModal
          report={qaReport}
          repairStatus={qaRepairStatus}
          onRerun={() => {
            setQaRepairStatus(null);
            setQaReport(engineRef.current?.runLiveQaDiagnostics() || null);
          }}
          onAutoRepair={() => {
            const res = engineRef.current?.runSafeAutoRepair();
            if (res) {
              setQaRepairStatus(res.message);
              showToast(res.message);
            }
            setQaReport(engineRef.current?.runLiveQaDiagnostics() || null);
          }}
          onClose={() => setQaReport(null)}
        />
      )}

      {/* Detained / Bail / Hospital Recovery Modal */}
      {screenState === 'gameover' && outcomeSnapshot && (
        <OutcomeModal
          kind={outcomeSnapshot.kind}
          title={outcomeSnapshot.title}
          subtitle={outcomeSnapshot.subtitle}
          finePaid={outcomeSnapshot.finePaid}
          bailCost={outcomeSnapshot.bailCost}
          politicalDiscountApplied={outcomeSnapshot.politicalDiscountApplied}
          cashRemaining={outcomeSnapshot.cashRemaining}
          completedJobs={outcomeSnapshot.completedJobs}
          onPayBail={() => {
            const paid = Math.min(outcomeSnapshot.bailCost, saveDataRef.current.cash);
            persistProgress({ cash: saveDataRef.current.cash - paid }, true);
            engineRef.current?.clearWantedLevel();
            setOutcomeSnapshot(null);
            setScreenState('playing');
            showToast(`Posted ₹${paid.toLocaleString('en-IN')} bail at Kotwali Thana.`);
          }}
          onServeTime={() => {
            const reduced = Math.min(
              Math.round(outcomeSnapshot.bailCost * 0.5),
              saveDataRef.current.cash
            );
            const nextH = (hud.hour + 6) % 24;
            const nextD = hud.day + (hud.hour + 6 >= 24 ? 1 : 0);
            engineRef.current?.setClock(nextH, nextD);
            engineRef.current?.clearWantedLevel();
            persistProgress(
              { cash: saveDataRef.current.cash - reduced, hour: nextH, day: nextD },
              true
            );
            setOutcomeSnapshot(null);
            setScreenState('playing');
            showToast(`Served 6 hours (+50% fine discount). Released on Day ${nextD}!`);
          }}
          onContinue={() => {
            setOutcomeSnapshot(null);
            setScreenState('playing');
          }}
        />
      )}
    </div>
  );
}
