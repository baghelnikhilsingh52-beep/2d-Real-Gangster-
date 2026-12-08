import { useCallback, useEffect, useRef, useState } from 'react';
import { IndrapurGameEngine, MobileInputState } from './game/engine';
import {
  ActiveDialogueState,
  ActiveJobState,
  ActiveMissionState,
  CharacterAppearance,
  CompanionState,
  GalleryPhoto,
  GameScreenState,
  GraphicsQuality,
  HudSnapshot,
  NpcPersonality,
  PedestrianDensity,
  PersistentSaveData,
  PlayableVehicleType,
  SavedOutfit,
  SmartphoneAppId,
  WeatherType,
} from './game/types';
import {
  createInitialSaveData,
  FURNITURE_CATALOG,
  INITIAL_COMPANIONS,
  JOB_CATALOG,
  LANDMARKS,
  MISSION_CATALOG,
  OUTFIT_CATALOG,
  PROPERTY_CATALOG,
  VEHICLE_CATALOG,
} from './game/worldData';
import {
  applyBankTransaction,
  computeJobReward,
  deserializeSaveData,
  formatClock,
  getRelationshipTier,
  SAVE_STORAGE_KEY,
  serializeSaveData,
} from './game/worldLogic';
import { soundEngine } from './game/audio';
import { TitleScreen } from './components/TitleScreen';
import { GameHUD } from './components/GameHUD';
import { SmartphoneModal } from './components/SmartphoneModal';
import { DialogueModal } from './components/DialogueModal';
import { OutcomeModal, PauseModal } from './components/PauseAndOutcomeModal';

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
  const [muted, setMuted] = useState(false);
  const [musicState, setMusicState] = useState(() => soundEngine.getMusicState());
  const [photos, setPhotos] = useState<GalleryPhoto[]>([]);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const [companions, setCompanions] = useState<CompanionState[]>(() =>
    INITIAL_COMPANIONS.map((base) => {
      const saved = saveData.companions.find((c) => c.id === base.id);
      return saved ? { ...base, affinity: saved.affinity, relationship: saved.relationship } : base;
    })
  );
  const companionsRef = useRef<CompanionState[]>(companions);
  companionsRef.current = companions;

  const [outcomeSnapshot, setOutcomeSnapshot] = useState<{
    title: string;
    subtitle: string;
    finePaid: number;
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
          } else {
            showToast(`${lm.name} (${lm.district}) — Exploring Indrapur.`);
          }
        },
        onPropertyEnter: (propertyId) => {
          const prop = PROPERTY_CATALOG.find((p) => p.id === propertyId);
          if (!prop) return;
          if (saveDataRef.current.ownedProperties.includes(propertyId)) {
            engineRef.current?.syncOwnedFurniture(saveDataRef.current.ownedFurniture);
            engineRef.current?.enterPropertyInterior(propertyId);
            showToast(`Welcome home to ${prop.name}`);
          } else {
            showToast(`${prop.name} is available in the Homes app for ₹${prop.price.toLocaleString('en-IN')}.`);
            setPhoneOpen(true);
            setPhoneApp('properties');
          }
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
          const def = MISSION_CATALOG.find((m) => m.id === current.missionId);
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
            persistProgress(
              {
                cash: saveDataRef.current.cash + totalPay,
                completedMissions: saveDataRef.current.completedMissions + 1,
                transactions: [
                  {
                    id: `tx_miss_${Date.now()}`,
                    label: `Mission: ${current.title}`,
                    amount: totalPay,
                    type: 'credit',
                    timeStr,
                  },
                  ...saveDataRef.current.transactions.slice(0, 19),
                ],
              },
              true
            );
            pushSms(
              def.giver,
              `Mission "${def.title}" complete! Transferred ₹${totalPay.toLocaleString('en-IN')}${bonus > 0 ? ' (includes ₹400 friend bonus)' : ''}.`
            );
            showToast(`Mission Complete! +₹${totalPay.toLocaleString('en-IN')}`);
          }
        },
        onMissionFailed: (reason) => {
          setActiveMission(null);
          engineRef.current?.setActiveMission(null);
          showToast(`Mission Failed: ${reason}`);
        },
        onArrested: (fine) => {
          const paid = Math.min(fine, saveDataRef.current.cash);
          const remaining = saveDataRef.current.cash - paid;
          if (activeMissionRef.current) {
            setActiveMission(null);
            engineRef.current?.setActiveMission(null);
          }
          persistProgress({ cash: remaining }, true);
          setOutcomeSnapshot({
            title: 'Kotwali Detained',
            subtitle: 'Traffic patrol escorted you to Kotwali Police Thana. Fine settled non-violently.',
            finePaid: paid,
            cashRemaining: remaining,
            completedJobs: saveDataRef.current.completedJobs,
          });
          setPhoneOpen(false);
          setActiveDialogue(null);
          setScreenState('gameover');
        },
        onClockAdvance: (hour, day) => {
          saveDataRef.current = { ...saveDataRef.current, hour, day };
        },
      }
    );

    engineRef.current = engine;
    engine.syncOwnedFurniture(init.ownedFurniture);
    if (screenStateRef.current === 'playing') {
      engine.setScreenState('playing');
    }

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [persistProgress, pushSms, showToast]);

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
        if (activeDialogue) {
          setActiveDialogue(null);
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

      if (e.code === 'Tab' && screenStateRef.current === 'playing') {
        e.preventDefault();
        setActiveDialogue(null);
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
  }, [phoneOpen, activeDialogue]);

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
      setActiveJob(null);
      setActiveMission(null);
      setActiveDialogue(null);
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
    const def = MISSION_CATALOG.find((m) => m.id === missionId);
    if (!def || def.checkpoints.length === 0) return;

    // Cancel active job so waypoints don't conflict
    setActiveJob(null);
    engineRef.current?.setActiveJob(null);

    const first = def.checkpoints[0];
    const state: ActiveMissionState = {
      missionId: def.id,
      kind: def.kind,
      title: def.title,
      reward: def.reward,
      checkpointIdx: 0,
      totalCheckpoints: def.checkpoints.length,
      targetX: first.x,
      targetZ: first.z,
      targetLabel: first.label,
      timeRemainingSec: def.timeLimitSec ?? null,
      requireEvadePolice: def.kind === 'escape_chase' || def.kind === 'friend_escape',
      companionBonus: Boolean(def.companionId),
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
      engineRef.current?.setWantedStars(Math.min(3, Math.max(1, def.wantedStars)) as 1 | 2 | 3);
    }

    setActiveMission(state);
    engineRef.current?.setActiveMission(state);
    setPhoneOpen(false);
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
    if (saveData.cash < prop.price) {
      showToast(`Need ₹${prop.price.toLocaleString('en-IN')} cash.`);
      return;
    }
    soundEngine.playSfx('cash');
    persistProgress({
      cash: saveData.cash - prop.price,
      ownedProperties: [...saveData.ownedProperties, propId],
    });
    showToast(`Acquired ${prop.name}! You can enter it anytime.`);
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

  const handleInteriorAction = (action: 'sleep' | 'eat' | 'decorate' | 'wardrobe' | 'exit') => {
    if (action === 'sleep') {
      const nextHour = (hud.hour + 8) % 24;
      const nextDay = hud.day + (hud.hour + 8 >= 24 ? 1 : 0);
      engineRef.current?.setClock(nextHour, nextDay);
      persistProgress({ hour: nextHour, day: nextDay, energy: 100, health: 100 });
      showToast(`Slept 8 hours. Good morning, Day ${nextDay}! Progress saved.`);
    } else if (action === 'eat') {
      persistProgress({ energy: 100, health: Math.min(100, saveData.health + 20) }, true);
      showToast('Enjoyed a fresh homemade meal! Energy 100%.');
    } else if (action === 'decorate') {
      setPhoneOpen(true);
      setPhoneApp('properties');
    } else if (action === 'wardrobe') {
      setPhoneOpen(true);
      setPhoneApp('wardrobe');
    } else if (action === 'exit') {
      engineRef.current?.exitPropertyInterior();
    }
  };

  const handleMobileInput = useCallback((patch: Partial<MobileInputState>) => {
    engineRef.current?.setMobileInput(patch);
  }, []);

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
        <GameHUD
          hud={hud}
          cash={saveData.cash}
          bankBalance={saveData.bankBalance}
          health={saveData.health}
          energy={saveData.energy}
          activeJob={activeJob}
          activeMission={activeMission}
          muted={muted}
          unreadMessages={unreadCount}
          toast={toast}
          onOpenPhone={() => {
            setActiveDialogue(null);
            setPhoneOpen(true);
            setSaveData((prev) => ({
              ...prev,
              messages: prev.messages.map((m) => ({ ...m, read: true })),
            }));
          }}
          onOpenMap={() => {
            setActiveDialogue(null);
            setPhoneApp('maps');
            setPhoneOpen(true);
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
          onInteriorAction={handleInteriorAction}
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
          onEnterProperty={(propId) => {
            engineRef.current?.syncOwnedFurniture(saveData.ownedFurniture);
            engineRef.current?.enterPropertyInterior(propId);
            setPhoneOpen(false);
          }}
          onBuyFurniture={handleBuyFurniture}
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
          onQuitToTitle={() => {
            persistProgress({ hour: hud.hour, day: hud.day, weather: hud.weather }, true);
            setPhoneOpen(false);
            setActiveDialogue(null);
            setScreenState('title');
          }}
        />
      )}

      {/* Detained / Release Outcome Modal */}
      {screenState === 'gameover' && outcomeSnapshot && (
        <OutcomeModal
          title={outcomeSnapshot.title}
          subtitle={outcomeSnapshot.subtitle}
          finePaid={outcomeSnapshot.finePaid}
          cashRemaining={outcomeSnapshot.cashRemaining}
          completedJobs={outcomeSnapshot.completedJobs}
          onContinue={() => {
            setOutcomeSnapshot(null);
            setScreenState('playing');
          }}
        />
      )}
    </div>
  );
}
