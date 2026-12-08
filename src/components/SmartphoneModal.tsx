import React, { useState } from 'react';
import {
  ActiveJobState,
  ActiveMissionState,
  BankTransaction,
  CharacterAppearance,
  CompanionState,
  GalleryPhoto,
  OwnedVehicle,
  PlayableVehicleType,
  SavedOutfit,
  SmartphoneAppId,
  SmsMessage,
  VehicleCategory,
} from '../game/types';
import {
  FURNITURE_CATALOG,
  JOB_CATALOG,
  LANDMARKS,
  MISSION_CATALOG,
  OUTFIT_CATALOG,
  PROPERTY_CATALOG,
  RADIO_STATIONS,
  VEHICLE_CATALOG,
  VEHICLE_COLORS,
} from '../game/worldData';
import { formatClock } from '../game/worldLogic';
import { MusicPlayerState } from '../game/audio';

interface SmartphoneModalProps {
  openApp: SmartphoneAppId;
  onSelectApp: (app: SmartphoneAppId) => void;
  onClose: () => void;
  hour: number;
  day: number;
  cash: number;
  bankBalance: number;
  transactions: BankTransaction[];
  messages: SmsMessage[];
  activeJob: ActiveJobState | null;
  activeMission: ActiveMissionState | null;
  completedMissions: number;
  ownedBusinesses: string[];
  ownedVehicles: OwnedVehicle[];
  ownedProperties: string[];
  ownedFurniture: string[];
  appearance: CharacterAppearance;
  ownedOutfits: string[];
  savedOutfits: SavedOutfit[];
  companions: CompanionState[];
  photos: GalleryPhoto[];
  musicState: MusicPlayerState;
  onSetWaypoint: (x: number, z: number, label: string, fastTravel: boolean) => void;
  onAcceptJob: (jobId: string) => void;
  onCancelJob: () => void;
  onStartMission: (missionId: string) => void;
  onCancelMission: () => void;
  onBuyBusiness: (jobId: string) => void;
  onCollectSalary: () => void;
  onBuyVehicle: (type: PlayableVehicleType, color: string) => void;
  onRecolorVehicle: (vehId: string, color: string) => void;
  onSummonVehicle: (vehId: string) => void;
  onToggleGarage: (vehId: string) => void;
  onBuyProperty: (propId: string) => void;
  onEnterProperty: (propId: string) => void;
  onBuyFurniture: (furnId: string) => void;
  onUpdateAppearance: (patch: Partial<CharacterAppearance>) => void;
  onBuyOrEquipOutfit: (outfitId: string) => void;
  onSaveOutfitPreset: (name: string) => void;
  onLoadOutfitPreset: (preset: SavedOutfit) => void;
  onBankAction: (kind: 'deposit' | 'withdraw', amount: number) => void;
  onMusicAction: (
    action: 'toggle' | 'next' | 'prev' | 'station' | 'volume' | 'upload',
    payload?: number | { name: string; url: string }
  ) => void;
  onCompanionAction: (
    companionId: string,
    action: 'toggle_follow' | 'toggle_wait' | 'chat' | 'restaurant' | 'shopping' | 'romance'
  ) => void;
  onCapturePhoto: () => void;
  onDeletePhoto: (id: string) => void;
}

const APP_TILES: { id: SmartphoneAppId; label: string; color: string; icon: string }[] = [
  { id: 'maps', label: 'Maps GPS', color: '#0f766e', icon: '🗺' },
  { id: 'missions', label: 'Missions', color: '#991b1b', icon: '🎯' },
  { id: 'jobs', label: 'Jobs', color: '#d97706', icon: '💼' },
  { id: 'vehicles', label: 'Vehicles', color: '#b91c1c', icon: '🏎' },
  { id: 'properties', label: 'Homes', color: '#9a3412', icon: '🏠' },
  { id: 'wardrobe', label: 'Style', color: '#be185d', icon: '👘' },
  { id: 'banking', label: 'Bank', color: '#1d4ed8', icon: '🏦' },
  { id: 'music', label: 'Music', color: '#7c3aed', icon: '🎵' },
  { id: 'contacts', label: 'Friends', color: '#047857', icon: '👥' },
  { id: 'messages', label: 'Messages', color: '#0284c7', icon: '💬' },
  { id: 'camera', label: 'Camera', color: '#475569', icon: '📷' },
  { id: 'gallery', label: 'Gallery', color: '#b45309', icon: '🖼' },
];

export const SmartphoneModal: React.FC<SmartphoneModalProps> = (props) => {
  const {
    openApp,
    onSelectApp,
    onClose,
    hour,
    day,
    cash,
    bankBalance,
    transactions,
    messages,
    activeJob,
    activeMission,
    completedMissions,
    ownedBusinesses,
    ownedVehicles,
    ownedProperties,
    ownedFurniture,
    appearance,
    ownedOutfits,
    savedOutfits,
    companions,
    photos,
    musicState,
  } = props;

  const [selectedColor, setSelectedColor] = useState(VEHICLE_COLORS[0].hex);
  const [vehCategory, setVehCategory] = useState<'all' | VehicleCategory>('all');
  const [bankAmount, setBankAmount] = useState('1000');
  const [presetName, setPresetName] = useState('');
  const [propTab, setPropTab] = useState<'homes' | 'furniture'>('homes');

  const passiveDailyTotal = JOB_CATALOG.filter(
    (j) => j.isBusiness && ownedBusinesses.includes(j.id)
  ).reduce((sum, j) => sum + (j.passiveIncome || 0), 0);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center sm:justify-end sm:pr-6 p-3 bg-[#090605]/70">
      <div
        role="dialog"
        aria-label="IndraPhone Smartphone"
        className="w-full max-w-[375px] h-[min(660px,90vh)] rounded-[28px] bg-[#16110e] border-[3px] border-[#d4a373]/60 shadow-2xl flex flex-col overflow-hidden text-[#fff6ea]"
      >
        {/* Top Phone Status Bar */}
        <div className="px-4 py-2.5 bg-[#1f1712] border-b border-[#e8b86d]/25 flex items-center justify-between text-xs">
          <span className="font-display font-bold tracking-wider text-[#fbbf24] tabular-nums">
            {formatClock(hour)} · Day {day}
          </span>
          <span className="text-[11px] text-[#d6b68d] font-medium">IndraPhone 5G</span>
          <button
            type="button"
            aria-label="Close Smartphone"
            onClick={onClose}
            className="px-2 py-0.5 rounded bg-[#2e221a] hover:bg-[#443125] text-[#f5e6d3] text-xs font-bold cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* Sub-app Header when inside an app */}
        {openApp !== 'home' && (
          <div className="px-3 py-2 bg-[#1c1510] border-b border-[#e8b86d]/20 flex items-center justify-between">
            <button
              type="button"
              onClick={() => onSelectApp('home')}
              className="px-2.5 py-1 rounded bg-[#2a1f18] text-xs font-semibold text-[#fbbf24] cursor-pointer"
            >
              ← Apps
            </button>
            <span className="font-display font-bold uppercase text-sm tracking-wider">
              {APP_TILES.find((t) => t.id === openApp)?.label || openApp}
            </span>
            <span className="text-xs text-[#fbbf24] font-semibold tabular-nums">
              ₹{cash.toLocaleString('en-IN')}
            </span>
          </div>
        )}

        {/* Phone Screen Body */}
        <div className="flex-1 overflow-y-auto p-3.5">
          {/* HOME SCREEN */}
          {openApp === 'home' && (
            <div className="flex flex-col gap-4">
              <div className="rounded-xl p-3 bg-[#241a13] border border-[#e8b86d]/30 flex items-center justify-between">
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-[#d6b68d]">Wallet / Bank</div>
                  <div className="font-display font-bold text-lg text-[#fbbf24] tabular-nums">
                    ₹{cash.toLocaleString('en-IN')}
                  </div>
                  <div className="text-xs text-[#cbd5e1] tabular-nums">
                    Bank: ₹{bankBalance.toLocaleString('en-IN')}
                  </div>
                </div>
                <div className="text-right text-xs text-[#e8d5bd]">
                  <div>{ownedVehicles.length} Vehicles</div>
                  <div>{ownedProperties.length} Homes</div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                {APP_TILES.map((app) => (
                  <button
                    key={app.id}
                    type="button"
                    onClick={() => onSelectApp(app.id)}
                    className="flex flex-col items-center justify-center gap-1.5 py-3 px-2 rounded-2xl bg-[#221913] hover:bg-[#2d2119] border border-[#e8b86d]/25 cursor-pointer"
                  >
                    <span
                      className="w-11 h-11 rounded-xl flex items-center justify-center text-xl shadow"
                      style={{ backgroundColor: app.color }}
                    >
                      {app.icon}
                    </span>
                    <span className="text-[11px] font-semibold text-[#f5e6d3]">{app.label}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* MAPS & GPS */}
          {openApp === 'maps' && (
            <div className="flex flex-col gap-2">
              <p className="text-xs text-[#d6b68d] mb-1">
                Tap a landmark in Indrapur to set a golden GPS beacon or take a quick city auto.
              </p>
              {LANDMARKS.map((lm) => (
                <div
                  key={lm.id}
                  className="p-2.5 rounded-xl bg-[#221913] border border-[#e8b86d]/25 flex items-center justify-between gap-2"
                >
                  <div>
                    <div className="text-xs font-bold text-[#fff6ea]">{lm.name}</div>
                    <div className="text-[11px] text-[#cbb092]">{lm.district}</div>
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => props.onSetWaypoint(lm.x, lm.z, lm.name, false)}
                      className="px-2.5 py-1.5 rounded-lg bg-[#d97706] text-[#140d08] text-[11px] font-bold cursor-pointer"
                    >
                      GPS
                    </button>
                    <button
                      type="button"
                      onClick={() => props.onSetWaypoint(lm.x, lm.z + lm.depth / 2 + 4, lm.name, true)}
                      className="px-2.5 py-1.5 rounded-lg bg-[#0f766e] text-white text-[11px] font-semibold cursor-pointer"
                    >
                      Go
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* MISSIONS (Fictional Open-World Challenges) */}
          {openApp === 'missions' && (
            <div className="flex flex-col gap-2.5">
              <div className="p-2.5 rounded-xl bg-[#241a13] border border-[#e8b86d]/30 flex items-center justify-between text-xs">
                <span className="text-[#d6b68d]">Completed Missions</span>
                <span className="font-display font-bold text-[#fbbf24] tabular-nums">{completedMissions}</span>
              </div>

              {activeMission && (
                <div className="p-3 rounded-xl bg-[#3b1515] border border-[#f87171]/60 flex flex-col gap-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#fca5a5]">ACTIVE: {activeMission.title}</span>
                    <button
                      type="button"
                      onClick={props.onCancelMission}
                      className="text-[11px] text-[#fde68a] underline cursor-pointer"
                    >
                      Abort
                    </button>
                  </div>
                  <div className="text-xs text-[#fff6ea]">
                    Objective ({activeMission.checkpointIdx + 1}/{activeMission.totalCheckpoints}):{' '}
                    <strong>{activeMission.targetLabel}</strong>
                  </div>
                </div>
              )}

              {MISSION_CATALOG.map((m) => (
                <div
                  key={m.id}
                  className="p-3 rounded-xl bg-[#221913] border border-[#e8b86d]/25 flex flex-col gap-1.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-[#fff6ea]">{m.title}</div>
                      <div className="text-[11px] text-[#cbb092]">
                        {m.giver} · {m.checkpoints.length} stage{m.checkpoints.length > 1 ? 's' : ''}
                      </div>
                    </div>
                    <span className="text-xs font-bold text-[#fbbf24] tabular-nums shrink-0">
                      ₹{m.reward.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5 text-[10px]">
                    {m.timeLimitSec && (
                      <span className="px-1.5 py-0.5 rounded bg-[#3b2214] text-[#fde68a] font-semibold">
                        Timer {m.timeLimitSec}s
                      </span>
                    )}
                    {m.wantedStars && (
                      <span className="px-1.5 py-0.5 rounded bg-[#451a1a] text-[#fca5a5] font-semibold">
                        Police {'★'.repeat(m.wantedStars)}
                      </span>
                    )}
                    {m.spawnVehicleType && (
                      <span className="px-1.5 py-0.5 rounded bg-[#14332b] text-[#5eead4] font-semibold">
                        Vehicle Provided
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-[#e3cba9]">{m.description}</p>
                  <button
                    type="button"
                    onClick={() => props.onStartMission(m.id)}
                    className="mt-1 py-1.5 rounded-lg bg-[#b91c1c] hover:bg-[#dc2626] text-white text-xs font-bold uppercase tracking-wide cursor-pointer"
                  >
                    Start Mission
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* JOBS & BUSINESSES */}
          {openApp === 'jobs' && (
            <div className="flex flex-col gap-2.5">
              {activeJob && (
                <div className="p-3 rounded-xl bg-[#382312] border border-[#f59e0b] flex flex-col gap-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#fbbf24]">ACTIVE: {activeJob.title}</span>
                    <button
                      type="button"
                      onClick={props.onCancelJob}
                      className="text-[11px] text-[#fca5a5] underline cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                  <div className="text-xs text-[#f5e6d3]">
                    {activeJob.stage === 'pickup' ? 'Go to Pickup:' : 'Deliver to:'}{' '}
                    <strong>{activeJob.targetLabel}</strong> (Reward ₹{activeJob.reward})
                  </div>
                </div>
              )}

              {passiveDailyTotal > 0 && (
                <div className="p-2.5 rounded-xl bg-[#14332b] border border-[#2dd4bf]/40 flex items-center justify-between">
                  <div>
                    <div className="text-xs font-bold text-[#5eead4]">Business Profits</div>
                    <div className="text-[11px] text-[#ccfbf1]">
                      ₹{passiveDailyTotal.toLocaleString('en-IN')} ready to claim
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={props.onCollectSalary}
                    className="px-3 py-1.5 rounded-lg bg-[#0d9488] text-white text-xs font-bold cursor-pointer"
                  >
                    Collect
                  </button>
                </div>
              )}

              {JOB_CATALOG.map((job) => {
                const isBizOwned = job.isBusiness && ownedBusinesses.includes(job.id);
                return (
                  <div
                    key={job.id}
                    className="p-3 rounded-xl bg-[#221913] border border-[#e8b86d]/25 flex flex-col gap-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-bold text-[#fff6ea]">{job.title}</div>
                        <div className="text-[11px] text-[#cbb092]">{job.employer}</div>
                      </div>
                      <span className="text-xs font-bold text-[#fbbf24] tabular-nums">
                        {job.isBusiness
                          ? `₹${(job.businessCost || 0).toLocaleString('en-IN')}`
                          : `₹${job.basePay}+`}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#e3cba9]">{job.description}</p>
                    {job.isBusiness ? (
                      <button
                        type="button"
                        disabled={isBizOwned}
                        onClick={() => props.onBuyBusiness(job.id)}
                        className={`mt-1 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                          isBizOwned
                            ? 'bg-[#2c221b] text-[#94a3b8] cursor-default'
                            : 'bg-[#0f766e] text-white'
                        }`}
                      >
                        {isBizOwned ? 'Owned Business' : `Buy Business (₹${job.businessCost})`}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => props.onAcceptJob(job.id)}
                        className="mt-1 py-1.5 rounded-lg bg-[#d97706] text-[#140d08] text-xs font-bold cursor-pointer"
                      >
                        Accept Job
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* VEHICLES & GARAGE */}
          {openApp === 'vehicles' && (
            <div className="flex flex-col gap-3">
              <div>
                <div className="text-[11px] uppercase tracking-wider text-[#d6b68d] mb-1.5">
                  Paint Customizer
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {VEHICLE_COLORS.map((c) => (
                    <button
                      key={c.hex}
                      type="button"
                      aria-label={`Select paint color ${c.name}`}
                      onClick={() => setSelectedColor(c.hex)}
                      className={`w-7 h-7 rounded-full border-2 cursor-pointer ${
                        selectedColor === c.hex ? 'border-white scale-110' : 'border-transparent'
                      }`}
                      style={{ backgroundColor: c.hex }}
                    />
                  ))}
                </div>
              </div>

              <div>
                <div className="text-[11px] uppercase tracking-wider text-[#fbbf24] font-bold mb-1.5">
                  Your Garage ({ownedVehicles.length})
                </div>
                <div className="flex flex-col gap-2">
                  {ownedVehicles.map((ov) => (
                    <div
                      key={ov.id}
                      className="p-2.5 rounded-xl bg-[#261c15] border border-[#e8b86d]/30 flex flex-col gap-1.5"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span
                            className="w-3.5 h-3.5 rounded-full border border-white/50"
                            style={{ backgroundColor: ov.color }}
                          />
                          <span className="text-xs font-bold">{ov.name}</span>
                        </div>
                        <span className="text-[10px] text-[#d6b68d]">
                          {ov.storedInGarage ? 'In Garage' : 'On Street'}
                        </span>
                      </div>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => props.onSummonVehicle(ov.id)}
                          className="flex-1 py-1.5 rounded bg-[#d97706] text-[#140d08] text-[11px] font-bold cursor-pointer"
                        >
                          Summon Here
                        </button>
                        <button
                          type="button"
                          onClick={() => props.onRecolorVehicle(ov.id, selectedColor)}
                          className="px-2.5 py-1.5 rounded bg-[#33251c] text-[#f5e6d3] text-[11px] font-semibold cursor-pointer"
                        >
                          Repaint
                        </button>
                        <button
                          type="button"
                          onClick={() => props.onToggleGarage(ov.id)}
                          className="px-2.5 py-1.5 rounded bg-[#33251c] text-[#cbd5e1] text-[11px] cursor-pointer"
                        >
                          {ov.storedInGarage ? 'Out' : 'Store'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <div className="text-[11px] uppercase tracking-wider text-[#d6b68d]">
                    Indrapur Vehicle Showroom
                  </div>
                  <span className="text-[10px] text-[#cbb092]">{VEHICLE_CATALOG.length} models</span>
                </div>
                <div className="grid grid-cols-4 gap-1 mb-2">
                  {(
                    [
                      { id: 'all', label: 'All' },
                      { id: 'ground', label: 'Ground' },
                      { id: 'air', label: 'Air' },
                      { id: 'rocket', label: 'Rocket' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setVehCategory(tab.id)}
                      className={`py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                        vehCategory === tab.id
                          ? 'bg-[#d97706] text-[#140d08]'
                          : 'bg-[#261c15] text-[#e8d5bd]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
                <div className="flex flex-col gap-2">
                  {VEHICLE_CATALOG.filter((vc) => vehCategory === 'all' || vc.category === vehCategory).map(
                    (vc) => (
                      <div
                        key={vc.type}
                        className="p-2.5 rounded-xl bg-[#221913] border border-[#e8b86d]/25 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold flex items-center gap-1.5 flex-wrap">
                            <span>{vc.name}</span>
                            <span className="text-[#fbbf24]">({vc.hindiTag})</span>
                            {vc.category !== 'ground' && (
                              <span className="px-1.5 py-0.5 rounded bg-[#0c4a6e] text-[#7dd3fc] text-[9px] uppercase">
                                {vc.category}
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-[#cbb092]">{vc.description}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => props.onBuyVehicle(vc.type, selectedColor)}
                          className="px-3 py-1.5 rounded-lg bg-[#0f766e] text-white text-xs font-bold shrink-0 cursor-pointer tabular-nums"
                        >
                          ₹{vc.price.toLocaleString('en-IN')}
                        </button>
                      </div>
                    )
                  )}
                </div>
              </div>
            </div>
          )}

          {/* PROPERTIES & FURNITURE */}
          {openApp === 'properties' && (
            <div className="flex flex-col gap-2.5">
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setPropTab('homes')}
                  className={`py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                    propTab === 'homes' ? 'bg-[#d97706] text-[#140d08]' : 'bg-[#261c15] text-[#e8d5bd]'
                  }`}
                >
                  Houses & Flats
                </button>
                <button
                  type="button"
                  onClick={() => setPropTab('furniture')}
                  className={`py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                    propTab === 'furniture' ? 'bg-[#d97706] text-[#140d08]' : 'bg-[#261c15] text-[#e8d5bd]'
                  }`}
                >
                  Interior Decor
                </button>
              </div>

              {propTab === 'homes'
                ? PROPERTY_CATALOG.map((prop) => {
                    const owned = ownedProperties.includes(prop.id);
                    return (
                      <div
                        key={prop.id}
                        className="p-3 rounded-xl bg-[#221913] border border-[#e8b86d]/25 flex flex-col gap-1.5"
                      >
                        <div className="flex justify-between items-start">
                          <div>
                            <div className="text-xs font-bold">{prop.name}</div>
                            <div className="text-[11px] text-[#cbb092]">{prop.district}</div>
                          </div>
                          <span className="text-xs font-bold text-[#fbbf24] tabular-nums">
                            {owned ? 'OWNED' : `₹${prop.price.toLocaleString('en-IN')}`}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#e3cba9]">{prop.description}</p>
                        {owned ? (
                          <button
                            type="button"
                            onClick={() => props.onEnterProperty(prop.id)}
                            className="py-1.5 rounded-lg bg-[#0f766e] text-white text-xs font-bold cursor-pointer"
                          >
                            Enter Home Interior
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => props.onBuyProperty(prop.id)}
                            className="py-1.5 rounded-lg bg-[#d97706] text-[#140d08] text-xs font-bold cursor-pointer"
                          >
                            {prop.mode === 'rent' ? 'Rent Apartment' : 'Buy Property'}
                          </button>
                        )}
                      </div>
                    );
                  })
                : FURNITURE_CATALOG.map((f) => {
                    const owned = ownedFurniture.includes(f.id);
                    return (
                      <div
                        key={f.id}
                        className="p-2.5 rounded-xl bg-[#221913] border border-[#e8b86d]/25 flex items-center justify-between"
                      >
                        <div>
                          <div className="text-xs font-bold">{f.name}</div>
                          <div className="text-[11px] text-[#cbb092] capitalize">Slot: {f.slot}</div>
                        </div>
                        <button
                          type="button"
                          disabled={owned}
                          onClick={() => props.onBuyFurniture(f.id)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                            owned ? 'bg-[#2c221b] text-[#94a3b8]' : 'bg-[#d97706] text-[#140d08]'
                          }`}
                        >
                          {owned ? 'Placed' : `₹${f.price}`}
                        </button>
                      </div>
                    );
                  })}
            </div>
          )}

          {/* WARDROBE & CHARACTER CUSTOMIZATION */}
          {openApp === 'wardrobe' && (
            <div className="flex flex-col gap-3">
              {/* Gender */}
              <div className="grid grid-cols-2 gap-2">
                {(['male', 'female'] as const).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => props.onUpdateAppearance({ gender: g })}
                    className={`py-2 rounded-lg text-xs font-bold uppercase cursor-pointer ${
                      appearance.gender === g
                        ? 'bg-[#d97706] text-[#140d08]'
                        : 'bg-[#261c15] text-[#e8d5bd]'
                    }`}
                  >
                    {g} Character
                  </button>
                ))}
              </div>

              {/* Hairstyles & Accessories */}
              <div>
                <div className="text-[11px] text-[#d6b68d] mb-1">Hairstyle / Pagdi</div>
                <div className="flex flex-wrap gap-1.5">
                  {(['short', 'wavy', 'bun', 'braid', 'turban'] as const).map((hs) => (
                    <button
                      key={hs}
                      type="button"
                      onClick={() => props.onUpdateAppearance({ hairStyle: hs })}
                      className={`px-2.5 py-1 rounded text-xs capitalize cursor-pointer ${
                        appearance.hairStyle === hs
                          ? 'bg-[#0f766e] text-white font-bold'
                          : 'bg-[#261c15] text-[#e8d5bd]'
                      }`}
                    >
                      {hs}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-[11px] text-[#d6b68d] mb-1">Accessories</div>
                <div className="flex flex-wrap gap-1.5">
                  {(['none', 'watch', 'sunglasses', 'gold_chain'] as const).map((acc) => (
                    <button
                      key={acc}
                      type="button"
                      onClick={() => props.onUpdateAppearance({ accessory: acc })}
                      className={`px-2.5 py-1 rounded text-xs capitalize cursor-pointer ${
                        appearance.accessory === acc
                          ? 'bg-[#0f766e] text-white font-bold'
                          : 'bg-[#261c15] text-[#e8d5bd]'
                      }`}
                    >
                      {acc.replace('_', ' ')}
                    </button>
                  ))}
                </div>
              </div>

              {/* Outfit Catalog */}
              <div className="flex flex-col gap-2">
                <div className="text-[11px] text-[#fbbf24] font-bold uppercase">
                  Indian Traditional, Modern & Casual Outfits
                </div>
                {OUTFIT_CATALOG.map((item) => {
                  const owned = ownedOutfits.includes(item.id);
                  const equipped = appearance.outfitId === item.id;
                  return (
                    <div
                      key={item.id}
                      className="p-2.5 rounded-xl bg-[#221913] border border-[#e8b86d]/25 flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className="w-6 h-6 rounded-md border border-white/30 shrink-0"
                          style={{ backgroundColor: item.primaryColor }}
                        />
                        <div>
                          <div className="text-xs font-bold">{item.name}</div>
                          <div className="text-[10px] text-[#cbb092] capitalize">
                            {item.category} · {item.description}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => props.onBuyOrEquipOutfit(item.id)}
                        className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold shrink-0 cursor-pointer ${
                          equipped
                            ? 'bg-[#0f766e] text-white'
                            : owned
                              ? 'bg-[#3b2c22] text-[#fbbf24]'
                              : 'bg-[#d97706] text-[#140d08]'
                        }`}
                      >
                        {equipped ? 'Wearing' : owned ? 'Wear' : `₹${item.price}`}
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* Save Outfit Preset */}
              <div className="p-2.5 rounded-xl bg-[#221913] border border-[#e8b86d]/25 flex flex-col gap-2">
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={presetName}
                    onChange={(e) => setPresetName(e.target.value)}
                    placeholder="Save outfit name..."
                    aria-label="Outfit preset name"
                    className="flex-1 px-2.5 py-1.5 rounded bg-[#150f0c] border border-[#e8b86d]/30 text-xs text-white"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!presetName.trim()) return;
                      props.onSaveOutfitPreset(presetName.trim());
                      setPresetName('');
                    }}
                    className="px-3 py-1.5 rounded bg-[#d97706] text-[#140d08] text-xs font-bold cursor-pointer"
                  >
                    Save
                  </button>
                </div>
                {savedOutfits.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {savedOutfits.map((so) => (
                      <button
                        key={so.id}
                        type="button"
                        onClick={() => props.onLoadOutfitPreset(so)}
                        className="px-2 py-1 rounded bg-[#2d2119] text-[11px] text-[#f5e6d3] border border-[#e8b86d]/25 cursor-pointer"
                      >
                        {so.name}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* BANKING */}
          {openApp === 'banking' && (
            <div className="flex flex-col gap-3">
              <div className="p-3.5 rounded-xl bg-[#162742] border border-[#60a5fa]/40">
                <div className="text-[10px] uppercase tracking-wider text-[#93c5fd]">
                  Indrapur National Bank
                </div>
                <div className="font-display font-bold text-2xl text-white tabular-nums mt-0.5">
                  ₹{bankBalance.toLocaleString('en-IN')}
                </div>
                <div className="text-xs text-[#bfdbfe] tabular-nums mt-1">
                  Wallet Cash: ₹{cash.toLocaleString('en-IN')}
                </div>
              </div>

              <div className="flex gap-2">
                <input
                  type="number"
                  min={100}
                  step={100}
                  value={bankAmount}
                  onChange={(e) => setBankAmount(e.target.value)}
                  aria-label="Transaction amount in rupees"
                  className="flex-1 px-3 py-2 rounded-lg bg-[#221913] border border-[#e8b86d]/35 text-sm text-white tabular-nums"
                />
                <button
                  type="button"
                  onClick={() => props.onBankAction('deposit', Number(bankAmount))}
                  className="px-3 py-2 rounded-lg bg-[#0f766e] text-white text-xs font-bold cursor-pointer"
                >
                  Deposit
                </button>
                <button
                  type="button"
                  onClick={() => props.onBankAction('withdraw', Number(bankAmount))}
                  className="px-3 py-2 rounded-lg bg-[#d97706] text-[#140d08] text-xs font-bold cursor-pointer"
                >
                  Withdraw
                </button>
              </div>

              <div className="flex flex-col gap-1.5">
                <div className="text-[11px] uppercase tracking-wider text-[#d6b68d]">
                  Recent Transactions
                </div>
                {transactions.slice(0, 8).map((tx) => (
                  <div
                    key={tx.id}
                    className="p-2 rounded-lg bg-[#221913] border border-[#e8b86d]/20 flex justify-between items-center text-xs"
                  >
                    <div>
                      <div className="font-medium text-[#fff6ea]">{tx.label}</div>
                      <div className="text-[10px] text-[#cbb092]">{tx.timeStr}</div>
                    </div>
                    <span
                      className={`font-bold tabular-nums ${
                        tx.type === 'credit' ? 'text-[#4ade80]' : 'text-[#fca5a5]'
                      }`}
                    >
                      {tx.type === 'credit' ? '+' : '-'}₹{tx.amount.toLocaleString('en-IN')}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* MUSIC & RADIO PLAYER */}
          {openApp === 'music' && (
            <div className="flex flex-col gap-3">
              <div className="p-4 rounded-xl bg-[#271b33] border border-[#a78bfa]/40 text-center">
                <div className="text-[10px] uppercase tracking-wider text-[#c4b5fd]">
                  {musicState.playing ? 'Now Playing' : 'Paused'}
                </div>
                <div className="font-display font-bold text-base text-white mt-1">
                  {musicState.activeCustomTrackId
                    ? musicState.customTracks.find((t) => t.id === musicState.activeCustomTrackId)
                        ?.name || 'Custom Track'
                    : RADIO_STATIONS[musicState.stationIndex].name}
                </div>
                <div className="text-xs text-[#ddd6fe]">
                  {musicState.activeCustomTrackId
                    ? 'User Local Playlist'
                    : RADIO_STATIONS[musicState.stationIndex].genre}
                </div>

                <div className="flex items-center justify-center gap-3 mt-4">
                  <button
                    type="button"
                    aria-label="Previous station"
                    onClick={() => props.onMusicAction('prev')}
                    className="w-10 h-10 rounded-full bg-[#3b294d] text-white font-bold cursor-pointer"
                  >
                    ⏮
                  </button>
                  <button
                    type="button"
                    aria-label={musicState.playing ? 'Pause music' : 'Play music'}
                    onClick={() => props.onMusicAction('toggle')}
                    className="w-12 h-12 rounded-full bg-[#d97706] text-[#140d08] font-bold text-lg cursor-pointer"
                  >
                    {musicState.playing ? '⏸' : '▶'}
                  </button>
                  <button
                    type="button"
                    aria-label="Next station"
                    onClick={() => props.onMusicAction('next')}
                    className="w-10 h-10 rounded-full bg-[#3b294d] text-white font-bold cursor-pointer"
                  >
                    ⏭
                  </button>
                </div>

                <div className="mt-4 flex items-center gap-2">
                  <span className="text-xs text-[#c4b5fd]">Vol</span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(musicState.volume * 100)}
                    aria-label="Music volume"
                    onChange={(e) => props.onMusicAction('volume', Number(e.target.value) / 100)}
                    className="flex-1 accent-[#d97706]"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <div className="text-[11px] uppercase tracking-wider text-[#d6b68d]">
                  Indrapur Radio Stations
                </div>
                {RADIO_STATIONS.map((st, idx) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => props.onMusicAction('station', idx)}
                    className={`p-2.5 rounded-xl text-left border cursor-pointer ${
                      musicState.stationIndex === idx && !musicState.activeCustomTrackId
                        ? 'bg-[#3b294d] border-[#c4b5fd]'
                        : 'bg-[#221913] border-[#e8b86d]/25'
                    }`}
                  >
                    <div className="text-xs font-bold">{st.name}</div>
                    <div className="text-[10px] text-[#cbb092]">{st.genre}</div>
                  </button>
                ))}
              </div>

              <label className="p-2.5 rounded-xl bg-[#221913] border border-dashed border-[#e8b86d]/40 text-center text-xs text-[#fbbf24] font-semibold cursor-pointer">
                + Add Your Own Audio Track (MP3/WAV/OGG)
                <input
                  type="file"
                  accept="audio/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      const url = URL.createObjectURL(file);
                      props.onMusicAction('upload', { name: file.name, url });
                    }
                  }}
                />
              </label>
            </div>
          )}

          {/* CONTACTS & COMPANIONS */}
          {openApp === 'contacts' && (
            <div className="flex flex-col gap-2.5">
              {companions.map((c) => (
                <div
                  key={c.id}
                  className="p-3 rounded-xl bg-[#221913] border border-[#e8b86d]/25 flex flex-col gap-2"
                >
                  <div className="flex justify-between items-start">
                    <div>
                      <div className="text-xs font-bold text-[#fff6ea]">{c.name}</div>
                      <div className="text-[11px] text-[#cbb092]">
                        {c.role} · {c.district}
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-[#2d2119] text-[10px] font-bold text-[#fbbf24]">
                      {c.relationship} ({c.affinity}%)
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => props.onCompanionAction(c.id, 'toggle_follow')}
                      className={`py-1.5 rounded text-[11px] font-bold cursor-pointer ${
                        c.following ? 'bg-[#0f766e] text-white' : 'bg-[#d97706] text-[#140d08]'
                      }`}
                    >
                      {c.following ? 'Stop Following' : 'Follow & Ride'}
                    </button>
                    {c.following ? (
                      <button
                        type="button"
                        onClick={() => props.onCompanionAction(c.id, 'toggle_wait')}
                        className={`py-1.5 rounded text-[11px] font-semibold cursor-pointer ${
                          c.waiting ? 'bg-[#2563eb] text-white' : 'bg-[#2f231b] text-[#fde68a]'
                        }`}
                      >
                        {c.waiting ? 'Resume Follow' : 'Wait Here'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => props.onCompanionAction(c.id, 'chat')}
                        className="py-1.5 rounded bg-[#2f231b] text-[#f5e6d3] text-[11px] font-semibold cursor-pointer"
                      >
                        Have Conversation
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => props.onCompanionAction(c.id, 'restaurant')}
                      className="py-1.5 rounded bg-[#2f231b] text-[#fde68a] text-[11px] cursor-pointer"
                    >
                      Visit Dhaba (₹200)
                    </button>
                    <button
                      type="button"
                      onClick={() => props.onCompanionAction(c.id, 'shopping')}
                      className="py-1.5 rounded bg-[#2f231b] text-[#bae6fd] text-[11px] cursor-pointer"
                    >
                      Mall Shopping (₹350)
                    </button>
                  </div>
                  {c.affinity >= 70 && c.relationship !== 'Partner' && (
                    <button
                      type="button"
                      onClick={() => props.onCompanionAction(c.id, 'romance')}
                      className="py-1.5 rounded bg-[#9d174d] text-white text-[11px] font-bold cursor-pointer"
                    >
                      Ask to Become Partner
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* MESSAGES */}
          {openApp === 'messages' && (
            <div className="flex flex-col gap-2">
              {messages.map((m) => (
                <div
                  key={m.id}
                  className="p-3 rounded-xl bg-[#221913] border border-[#e8b86d]/25 flex flex-col gap-1"
                >
                  <div className="flex justify-between text-xs">
                    <span className="font-bold text-[#fbbf24]">{m.sender}</span>
                    <span className="text-[10px] text-[#cbb092]">{m.timeStr}</span>
                  </div>
                  <p className="text-xs text-[#f5e6d3] leading-relaxed">{m.text}</p>
                </div>
              ))}
            </div>
          )}

          {/* CAMERA */}
          {openApp === 'camera' && (
            <div className="flex flex-col items-center justify-center gap-4 py-8 text-center">
              <div className="w-20 h-20 rounded-full bg-[#261c15] border-2 border-[#fbbf24] flex items-center justify-center text-3xl">
                📷
              </div>
              <p className="text-xs text-[#e3cba9] max-w-[240px]">
                Snap a live 3D photograph of Indrapur straight from your active viewport and save it to your Gallery.
              </p>
              <button
                type="button"
                onClick={props.onCapturePhoto}
                className="px-6 py-3 rounded-full bg-[#d97706] text-[#140d08] font-display font-bold uppercase tracking-wider cursor-pointer"
              >
                Capture Photo
              </button>
            </div>
          )}

          {/* GALLERY */}
          {openApp === 'gallery' && (
            <div className="flex flex-col gap-3">
              {photos.length === 0 ? (
                <div className="py-10 text-center text-xs text-[#cbb092]">
                  No photos captured yet. Open Camera to take a snapshot of Indrapur!
                </div>
              ) : (
                photos.map((p) => (
                  <div
                    key={p.id}
                    className="rounded-xl overflow-hidden bg-[#221913] border border-[#e8b86d]/30"
                  >
                    <img src={p.dataUrl} alt={p.caption} className="w-full h-36 object-cover block" />
                    <div className="p-2 flex items-center justify-between text-xs">
                      <div>
                        <div className="font-semibold">{p.caption}</div>
                        <div className="text-[10px] text-[#cbb092]">{p.timeStr}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => props.onDeletePhoto(p.id)}
                        className="px-2 py-1 rounded bg-[#451a1a] text-[#fca5a5] text-[10px] cursor-pointer"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
