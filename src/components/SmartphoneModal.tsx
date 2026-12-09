import React, { useState } from 'react';
import {
  ActiveJobState,
  ActiveMissionState,
  BankTransaction,
  CharacterAppearance,
  CompanionState,
  DestructionStats,
  DistrictTerritoryState,
  DynamicWorldState,
  GalleryPhoto,
  HomeLayoutPreset,
  MegaWorldProgressState,
  OrgMemberRole,
  OrgMemberState,
  OwnedVehicle,
  OwnedWeaponState,
  PlayableVehicleType,
  PoliticalState,
  PropertyCategory,
  SavedOutfit,
  SmartphoneAppId,
  SmsMessage,
  VehicleCategory,
  WeaponId,
} from '../game/types';
import {
  FURNITURE_CATALOG,
  JOB_CATALOG,
  LANDMARKS,
  MEDICAL_CATALOG,
  MISSION_CATALOG,
  OUTFIT_CATALOG,
  POLITICAL_PARTIES,
  PROPERTY_CATALOG,
  RADIO_STATIONS,
  VEHICLE_CATALOG,
  VEHICLE_COLORS,
  WEAPON_CATALOG,
} from '../game/worldData';
import { computeTerritoryTribute, formatClock } from '../game/worldLogic';
import { computeBusinessEmpireSummary } from '../game/worldSim';
import { isMissionUnlocked } from '../game/missions200';
import { MusicPlayerState } from '../game/audio';
import {
  CITY_GOVERNMENTS,
  CLASSIFIED_DOCUMENTS,
  computePropertySellValue,
  computeRealEstateHourlyCashflow,
  HOME_LAYOUT_PRESETS,
  HOME_WALL_COLOR_PRESETS,
  SECRET_LOCATIONS,
} from '../game/megaWorld';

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
  completedMissionIds: string[];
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
  health: number;
  armor: number;
  helmetDurability: number;
  protectionLevel: number;
  equippedWeapon: WeaponId;
  weapons: OwnedWeaponState[];
  narmadaUnlocked: boolean;
  organizationName: string;
  orgMembers: OrgMemberState[];
  territories: DistrictTerritoryState[];
  politics: PoliticalState;
  destruction: DestructionStats;
  worldSim: DynamicWorldState;
  megaWorld?: MegaWorldProgressState;
  onSetWaypoint: (x: number, z: number, label: string, fastTravel: boolean) => void;
  onAcceptJob: (jobId: string) => void;
  onCancelJob: () => void;
  onStartMission: (missionId: string) => void;
  onCancelMission: () => void;
  onOpenMissionHub: () => void;
  onBuyBusiness: (jobId: string) => void;
  onCollectSalary: () => void;
  onBuyVehicle: (type: PlayableVehicleType, color: string) => void;
  onRecolorVehicle: (vehId: string, color: string) => void;
  onSummonVehicle: (vehId: string) => void;
  onToggleGarage: (vehId: string) => void;
  onBuyProperty: (propId: string) => void;
  onSellProperty?: (propId: string) => void;
  onToggleLeaseProperty?: (propId: string) => void;
  onCustomizeProperty?: (propId: string, patch: { wallColor?: string; layout?: HomeLayoutPreset }) => void;
  onEnterProperty: (propId: string) => void;
  onBuyFurniture: (furnId: string) => void;
  onUpgradeClearance?: () => void;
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
  onBuyWeapon: (weaponId: WeaponId) => void;
  onBuyAmmo: (weaponId: WeaponId) => void;
  onUpgradeWeapon: (weaponId: WeaponId) => void;
  onEquipWeapon: (weaponId: WeaponId) => void;
  onActivateNarmada: () => void;
  onBuyMedicalItem: (
    itemId: 'medkit' | 'kevlar_armor' | 'tactical_helmet' | 'stamina_tonic' | 'protection_upgrade'
  ) => void;
  onCollectTribute: () => void;
  onUpgradeTerritorySecurity: (territoryId: string) => void;
  onSetTerritoryHq: (territoryId: string) => void;
  onLaunchDistrictTakeover: (territoryId: string) => void;
  onSelectParty: (party: string) => void;
  onCreatePoliticalParty: (name: string) => void;
  onGivePublicSpeech: () => void;
  onCampaignDistrict: () => void;
  onUpdateBudget: (key: keyof DynamicWorldState['budgetAllocation'], delta: number) => void;
  onFundConstruction: (projectId: string) => void;
  onBusinessEmpireAction: (businessId: string, action: 'buy' | 'expand' | 'hire' | 'fire') => void;
  onRunElection: () => void;
  onPoliticalPolicy: (policy: 'tax_cut' | 'patrol_surge' | 'festival' | 'fund_rebuild') => void;
  onRenameOrg: (name: string) => void;
  onChangeMemberRole: (memberId: string, role: OrgMemberRole) => void;
  onDispatchOrgOp: () => void;
  onRecruitCompanionToOrg: (companionId: string) => void;
  onOpenFullMap: () => void;
  onOpenSpaceNav: () => void;
}

const APP_TILES: { id: SmartphoneAppId; label: string; color: string; icon: string }[] = [
  { id: 'maps', label: 'Atlas Map', color: '#0f766e', icon: '🗺' },
  { id: 'space', label: 'ISRA Space', color: '#0891b2', icon: '🚀' },
  { id: 'missions', label: 'Missions', color: '#991b1b', icon: '🎯' },
  { id: 'intel', label: 'Intel Files', color: '#0e7490', icon: '🛸' },
  { id: 'cities', label: '6 Cities', color: '#4338ca', icon: '🏙' },
  { id: 'properties', label: 'Real Estate', color: '#9a3412', icon: '🏠' },
  { id: 'weapons', label: 'Weapons', color: '#dc2626', icon: '🔫' },
  { id: 'medical', label: 'Medical', color: '#059669', icon: '🏥' },
  { id: 'territory', label: 'Territory', color: '#ea580c', icon: '🏴' },
  { id: 'politics', label: 'Politics', color: '#4f46e5', icon: '🏛' },
  { id: 'organization', label: 'Syndicate', color: '#7e22ce', icon: '👑' },
  { id: 'jobs', label: 'Business', color: '#d97706', icon: '💼' },
  { id: 'vehicles', label: 'Vehicles', color: '#b91c1c', icon: '🏎' },
  { id: 'wardrobe', label: 'Style', color: '#be185d', icon: '👘' },
  { id: 'banking', label: 'Bank', color: '#1d4ed8', icon: '🏦' },
  { id: 'music', label: 'Music', color: '#7c3aed', icon: '🎵' },
  { id: 'contacts', label: 'Friends', color: '#047857', icon: '👥' },
  { id: 'messages', label: 'Messages', color: '#0284c7', icon: '💬' },
  { id: 'camera', label: 'Camera', color: '#475569', icon: '📷' },
  { id: 'gallery', label: 'Gallery', color: '#b45309', icon: '🖼' },
];

const ORG_ROLES: OrgMemberRole[] = [
  'Enforcer',
  'Driver',
  'Business Manager',
  'Scout',
  'Bodyguard',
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
    completedMissionIds,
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
    health,
    armor,
    helmetDurability,
    protectionLevel,
    equippedWeapon,
    weapons,
    narmadaUnlocked,
    organizationName,
    orgMembers,
    territories,
    politics,
    destruction,
    worldSim,
    megaWorld,
  } = props;

  const [selectedColor, setSelectedColor] = useState(VEHICLE_COLORS[0].hex);
  const [vehCategory, setVehCategory] = useState<'all' | VehicleCategory>('all');
  const [bankAmount, setBankAmount] = useState('1000');
  const [presetName, setPresetName] = useState('');
  const [propTab, setPropTab] = useState<'homes' | 'customize' | 'furniture'>('homes');
  const [propCatFilter, setPropCatFilter] = useState<'all' | PropertyCategory>('all');
  const [selectedCustomPropId, setSelectedCustomPropId] = useState<string>(ownedProperties[0] || 'prop_shanti_flat');
  const [intelTab, setIntelTab] = useState<'sites' | 'docs'>('sites');
  const [orgNameDraft, setOrgNameDraft] = useState(organizationName);
  const [customPartyDraft, setCustomPartyDraft] = useState('');
  const [jobsTab, setJobsTab] = useState<'empire' | 'gigs'>('empire');

  const ownedWeaponMap = new Map(weapons.map((w) => [w.id, w]));
  const ownedDistrictCount = territories.filter((t) => t.owner === 'player').length;
  const hourlyTribute = computeTerritoryTribute(territories, politics.taxDiscountActive);
  const empireSummary = computeBusinessEmpireSummary(
    worldSim.businesses,
    worldSim.economicGrowthRate,
    politics.taxDiscountActive
  );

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
                    onClick={() => {
                      if (app.id === 'space') {
                        onClose();
                        props.onOpenSpaceNav();
                      } else {
                        onSelectApp(app.id);
                      }
                    }}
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
              <button
                type="button"
                onClick={() => {
                  onClose();
                  props.onOpenFullMap();
                }}
                className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-extrabold text-xs uppercase tracking-wide cursor-pointer"
              >
                Open Full 5x State Interactive Map
              </button>
              <p className="text-xs text-[#d6b68d] mb-1">
                Tap a landmark in Indrapur Pradesh to set a golden GPS beacon or fast travel.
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

          {/* MISSIONS (200 Open-World Campaign Missions) */}
          {openApp === 'missions' && (
            <div className="flex flex-col gap-2.5" data-testid="phone-missions-app">
              <div className="p-2.5 rounded-xl bg-[#241a13] border border-[#e8b86d]/30 flex items-center justify-between text-xs">
                <span className="text-[#d6b68d]">Campaign Progress</span>
                <span className="font-display font-bold text-[#fbbf24] tabular-nums">
                  {Math.max(completedMissions, completedMissionIds.length)} / {MISSION_CATALOG.length}
                </span>
              </div>

              <button
                type="button"
                data-testid="phone-open-mission-hub"
                onClick={() => {
                  onClose();
                  props.onOpenMissionHub();
                }}
                className="w-full py-2.5 rounded-xl bg-[#b91c1c] hover:bg-[#dc2626] text-white font-display font-bold text-xs uppercase tracking-wider cursor-pointer"
              >
                Open 200-Mission Command Center [J]
              </button>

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

              <div className="text-[10px] uppercase tracking-wider text-[#d6b68d]">
                Quick-Launch Unlocked Missions
              </div>

              {MISSION_CATALOG.filter((m) => isMissionUnlocked(m, completedMissionIds))
                .slice(0, 18)
                .map((m) => (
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

          {/* BUSINESS EMPIRE & JOBS */}
          {openApp === 'jobs' && (
            <div className="flex flex-col gap-2.5" data-testid="phone-jobs-app">
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  data-testid="jobs-tab-empire"
                  onClick={() => setJobsTab('empire')}
                  className={`py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                    jobsTab === 'empire' ? 'bg-[#d97706] text-[#140d08]' : 'bg-[#261c15] text-[#e8d5bd]'
                  }`}
                >
                  Business Empire ({empireSummary.ownedCount}/{worldSim.businesses.length})
                </button>
                <button
                  type="button"
                  data-testid="jobs-tab-gigs"
                  onClick={() => setJobsTab('gigs')}
                  className={`py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                    jobsTab === 'gigs' ? 'bg-[#d97706] text-[#140d08]' : 'bg-[#261c15] text-[#e8d5bd]'
                  }`}
                >
                  City Jobs & Shops
                </button>
              </div>

              {jobsTab === 'empire' ? (
                <>
                  {/* Live Business Empire P&L Dashboard */}
                  <div
                    className="p-3 rounded-xl bg-[#112622] border border-[#2dd4bf]/45 flex flex-col gap-2"
                    data-testid="business-empire-pnl"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] uppercase tracking-wider text-[#99f6e4] font-bold">
                        Live Empire P&amp;L · Growth x{worldSim.economicGrowthRate.toFixed(2)}
                      </span>
                      <span className="text-[10px] text-[#5eead4] font-bold">
                        {empireSummary.totalEmployees} Staff
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5 text-center">
                      <div className="p-1.5 rounded-lg bg-[#0d1f1c]">
                        <div className="text-[9px] text-[#99f6e4] uppercase">Gross/hr</div>
                        <div className="font-display font-bold text-xs text-[#4ade80] tabular-nums">
                          ₹{empireSummary.grossRevenuePerHour.toLocaleString('en-IN')}
                        </div>
                      </div>
                      <div className="p-1.5 rounded-lg bg-[#0d1f1c]">
                        <div className="text-[9px] text-[#99f6e4] uppercase">Cost/hr</div>
                        <div className="font-display font-bold text-xs text-[#fca5a5] tabular-nums">
                          ₹{empireSummary.totalExpensesPerHour.toLocaleString('en-IN')}
                        </div>
                      </div>
                      <div className="p-1.5 rounded-lg bg-[#0d1f1c]">
                        <div className="text-[9px] text-[#99f6e4] uppercase">Net/hr</div>
                        <div className="font-display font-bold text-xs text-[#fbbf24] tabular-nums">
                          ₹{empireSummary.netProfitPerHour.toLocaleString('en-IN')}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center justify-between text-[10px] text-[#ccfbf1]">
                      <span>Avg Market Share: {empireSummary.avgMarketShare}%</span>
                      <span>Auto-deposited hourly to Bank</span>
                    </div>
                  </div>

                  {worldSim.businesses.map((biz) => {
                    const expandCost = Math.round(biz.purchaseCost * 0.45 * biz.level);
                    return (
                      <div
                        key={biz.id}
                        data-testid={`enterprise-card-${biz.id}`}
                        className={`p-3 rounded-xl border flex flex-col gap-2 ${
                          biz.owned
                            ? 'bg-[#192620] border-[#34d399]/40'
                            : 'bg-[#221913] border-[#e8b86d]/25'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-xs font-bold text-[#fff6ea] flex items-center gap-1.5 flex-wrap">
                              <span>{biz.name}</span>
                              <span className="px-1.5 py-0.5 rounded bg-[#2d2119] text-[9px] text-[#fbbf24] uppercase">
                                {biz.type}
                              </span>
                            </div>
                            <div className="text-[10px] text-[#cbb092]">{biz.district}</div>
                          </div>
                          <button
                            type="button"
                            onClick={() => props.onSetWaypoint(biz.x, biz.z, biz.name, false)}
                            className="px-2 py-0.5 rounded bg-[#33251c] text-[10px] text-[#fde68a] font-semibold cursor-pointer shrink-0"
                          >
                            GPS
                          </button>
                        </div>

                        <div className="flex items-center justify-between text-[10px] text-[#e3cba9]">
                          <span>Base Rev: ₹{biz.baseRevenuePerHour}/hr</span>
                          <span>
                            Rival: {biz.rivalName} ({biz.rivalStrength})
                          </span>
                        </div>

                        {biz.owned ? (
                          <>
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="text-[#86efac] font-bold">
                                Level {biz.level}/5 · Staff {biz.employees}/{biz.maxEmployees}
                              </span>
                              <span className="text-[#fbbf24] font-bold tabular-nums">
                                Share {biz.marketShare}%
                              </span>
                            </div>
                            <div className="h-1.5 rounded-full bg-[#131a16] overflow-hidden">
                              <div
                                className="h-full bg-[#22c55e]"
                                style={{ width: `${biz.marketShare}%` }}
                              />
                            </div>
                            <div className="grid grid-cols-3 gap-1.5">
                              <button
                                type="button"
                                data-testid={`biz-expand-${biz.id}`}
                                disabled={biz.level >= 5}
                                onClick={() => props.onBusinessEmpireAction(biz.id, 'expand')}
                                className={`py-1.5 rounded-lg text-[10px] font-bold cursor-pointer ${
                                  biz.level >= 5
                                    ? 'bg-[#2c221b] text-[#94a3b8]'
                                    : 'bg-[#d97706] text-[#140d08]'
                                }`}
                              >
                                {biz.level >= 5 ? 'Max Lv' : `Expand ₹${expandCost.toLocaleString('en-IN')}`}
                              </button>
                              <button
                                type="button"
                                data-testid={`biz-hire-${biz.id}`}
                                disabled={biz.employees >= biz.maxEmployees}
                                onClick={() => props.onBusinessEmpireAction(biz.id, 'hire')}
                                className="py-1.5 rounded-lg bg-[#0f766e] text-white text-[10px] font-bold cursor-pointer"
                              >
                                Hire +1 (₹400)
                              </button>
                              <button
                                type="button"
                                data-testid={`biz-fire-${biz.id}`}
                                disabled={biz.employees <= 1}
                                onClick={() => props.onBusinessEmpireAction(biz.id, 'fire')}
                                className="py-1.5 rounded-lg bg-[#3b2214] text-[#fca5a5] text-[10px] font-bold cursor-pointer"
                              >
                                Fire -1
                              </button>
                            </div>
                          </>
                        ) : (
                          <button
                            type="button"
                            data-testid={`biz-buy-${biz.id}`}
                            onClick={() => props.onBusinessEmpireAction(biz.id, 'buy')}
                            className="py-1.5 rounded-lg bg-[#0f766e] hover:bg-[#14b8a6] text-white text-xs font-bold cursor-pointer"
                          >
                            Acquire Enterprise · ₹{biz.purchaseCost.toLocaleString('en-IN')}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </>
              ) : (
                <>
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
                        <div className="text-xs font-bold text-[#5eead4]">Local Shop Profits</div>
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
                            {isBizOwned ? 'Owned Shop' : `Buy Shop (₹${job.businessCost})`}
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
                </>
              )}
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
                <div className="grid grid-cols-5 gap-1 mb-2">
                  {(
                    [
                      { id: 'all', label: 'All' },
                      { id: 'ground', label: 'Ground' },
                      { id: 'boat', label: 'Ships' },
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

          {/* REAL ESTATE MARKET (ALL 10 CATEGORIES), RENTING & HOME CUSTOMIZATION */}
          {openApp === 'properties' && (
            <div className="flex flex-col gap-2.5" data-testid="phone-properties-app">
              {(() => {
                const leased = megaWorld?.leasedProperties || [];
                const cashflow = computeRealEstateHourlyCashflow(ownedProperties, leased);
                return (
                  <div className="p-2.5 rounded-xl bg-[#241a13] border border-[#e8b86d]/35 flex flex-col gap-1">
                    <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-[#d6b68d]">
                      <span>Portfolio · {ownedProperties.length} Owned · {cashflow.leasedCount} Leased</span>
                      <span className={cashflow.netHourlyIncome >= 0 ? 'text-[#4ade80] font-bold' : 'text-[#fca5a5] font-bold'}>
                        Net {cashflow.netHourlyIncome >= 0 ? '+' : ''}₹{cashflow.netHourlyIncome}/hr
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[10px] text-[#cbb092]">
                      <span>Rent Income: +₹{cashflow.grossRent}/hr</span>
                      <span>Upkeep: -₹{cashflow.totalUpkeep}/hr</span>
                    </div>
                  </div>
                );
              })()}

              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  data-testid="prop-tab-homes"
                  onClick={() => setPropTab('homes')}
                  className={`py-1.5 rounded-lg text-[11px] font-bold cursor-pointer ${
                    propTab === 'homes' ? 'bg-[#d97706] text-[#140d08]' : 'bg-[#261c15] text-[#e8d5bd]'
                  }`}
                >
                  Market ({PROPERTY_CATALOG.length})
                </button>
                <button
                  type="button"
                  data-testid="prop-tab-customize"
                  onClick={() => setPropTab('customize')}
                  className={`py-1.5 rounded-lg text-[11px] font-bold cursor-pointer ${
                    propTab === 'customize' ? 'bg-[#d97706] text-[#140d08]' : 'bg-[#261c15] text-[#e8d5bd]'
                  }`}
                >
                  Customize
                </button>
                <button
                  type="button"
                  data-testid="prop-tab-furniture"
                  onClick={() => setPropTab('furniture')}
                  className={`py-1.5 rounded-lg text-[11px] font-bold cursor-pointer ${
                    propTab === 'furniture' ? 'bg-[#d97706] text-[#140d08]' : 'bg-[#261c15] text-[#e8d5bd]'
                  }`}
                >
                  Decor
                </button>
              </div>

              {propTab === 'homes' && (
                <>
                  <div className="flex flex-wrap gap-1">
                    {(
                      [
                        { id: 'all', label: 'All 10 Types' },
                        { id: 'village_house', label: 'Village' },
                        { id: 'wooden_cottage', label: 'Wooden' },
                        { id: 'traditional_house', label: 'Traditional' },
                        { id: 'modern_apartment', label: 'Apartment' },
                        { id: 'luxury_villa', label: 'Villa' },
                        { id: 'glass_penthouse', label: 'Penthouse' },
                        { id: 'mountain_cabin', label: 'Cabin' },
                        { id: 'beach_house', label: 'Beach' },
                        { id: 'commercial_property', label: 'Commercial' },
                        { id: 'large_mansion', label: 'Mansion' },
                      ] as const
                    ).map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setPropCatFilter(cat.id)}
                        className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                          propCatFilter === cat.id
                            ? 'bg-[#fbbf24] text-[#140d08]'
                            : 'bg-[#261c15] text-[#d6b68d]'
                        }`}
                      >
                        {cat.label}
                      </button>
                    ))}
                  </div>

                  {PROPERTY_CATALOG.filter((p) => propCatFilter === 'all' || p.category === propCatFilter).map((prop) => {
                    const owned = ownedProperties.includes(prop.id);
                    const isLeased = (megaWorld?.leasedProperties || []).includes(prop.id);
                    const sellValue = computePropertySellValue(prop);
                    return (
                      <div
                        key={prop.id}
                        data-testid={`property-card-${prop.id}`}
                        className={`p-3 rounded-xl border flex flex-col gap-1.5 ${
                          owned ? 'bg-[#192620] border-[#34d399]/40' : 'bg-[#221913] border-[#e8b86d]/25'
                        }`}
                      >
                        <div className="flex justify-between items-start gap-2">
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-[#fff6ea]">{prop.name}</div>
                            <div className="text-[10px] text-[#cbb092]">
                              {prop.district} · {prop.architectureStyle.toUpperCase()} · {prop.rooms.length} Rooms
                            </div>
                          </div>
                          <span className="text-xs font-bold text-[#fbbf24] tabular-nums shrink-0">
                            {owned ? (isLeased ? 'LEASED' : 'OWNED') : `₹${prop.price.toLocaleString('en-IN')}`}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#e3cba9]">{prop.description}</p>
                        <div className="flex items-center justify-between text-[10px] text-[#99f6e4]">
                          <span>Lease Income: +₹{prop.monthlyRentIncome}/hr</span>
                          <span>Upkeep: ₹{prop.upkeepPerHour}/hr</span>
                        </div>
                        {owned ? (
                          <div className="grid grid-cols-3 gap-1.5 pt-1">
                            <button
                              type="button"
                              data-testid={`enter-prop-${prop.id}`}
                              onClick={() => props.onEnterProperty(prop.id)}
                              className="py-1.5 rounded-lg bg-[#0f766e] text-white text-[10px] font-bold cursor-pointer"
                            >
                              Enter Home
                            </button>
                            <button
                              type="button"
                              data-testid={`lease-prop-${prop.id}`}
                              onClick={() => props.onToggleLeaseProperty?.(prop.id)}
                              className={`py-1.5 rounded-lg text-[10px] font-bold cursor-pointer ${
                                isLeased ? 'bg-[#1d4ed8] text-white' : 'bg-[#33251c] text-[#fde68a]'
                              }`}
                            >
                              {isLeased ? 'End Lease' : 'Rent Out'}
                            </button>
                            <button
                              type="button"
                              data-testid={`sell-prop-${prop.id}`}
                              onClick={() => props.onSellProperty?.(prop.id)}
                              className="py-1.5 rounded-lg bg-[#7f1d1d] text-[#fecaca] text-[10px] font-bold cursor-pointer"
                            >
                              Sell ₹{sellValue.toLocaleString('en-IN')}
                            </button>
                          </div>
                        ) : (
                          <div className="flex gap-1.5 pt-1">
                            <button
                              type="button"
                              data-testid={`buy-prop-${prop.id}`}
                              onClick={() => props.onBuyProperty(prop.id)}
                              className="flex-1 py-1.5 rounded-lg bg-[#d97706] text-[#140d08] text-xs font-bold cursor-pointer"
                            >
                              Buy Property · ₹{prop.price.toLocaleString('en-IN')}
                            </button>
                            <button
                              type="button"
                              onClick={() => props.onSetWaypoint(prop.x, prop.z, prop.name, false)}
                              className="px-2.5 py-1.5 rounded-lg bg-[#33251c] text-[#fde68a] text-[10px] font-bold cursor-pointer"
                            >
                              GPS
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </>
              )}

              {propTab === 'customize' && (
                <div className="flex flex-col gap-3" data-testid="home-customize-panel">
                  {ownedProperties.length === 0 ? (
                    <div className="p-4 rounded-xl bg-[#221913] text-xs text-[#cbb092] text-center">
                      Buy any house, apartment, villa, or penthouse first to paint walls and customize room layouts!
                    </div>
                  ) : (
                    <>
                      <div>
                        <div className="text-[11px] uppercase tracking-wider text-[#d6b68d] mb-1">Select Owned Residence</div>
                        <select
                          value={ownedProperties.includes(selectedCustomPropId) ? selectedCustomPropId : ownedProperties[0]}
                          onChange={(e) => setSelectedCustomPropId(e.target.value)}
                          className="w-full px-2.5 py-2 rounded-lg bg-[#241a13] border border-[#e8b86d]/35 text-xs text-white"
                        >
                          {ownedProperties.map((pid) => {
                            const p = PROPERTY_CATALOG.find((x) => x.id === pid);
                            return (
                              <option key={pid} value={pid}>
                                {p?.name || pid}
                              </option>
                            );
                          })}
                        </select>
                      </div>

                      {(() => {
                        const activePid = ownedProperties.includes(selectedCustomPropId)
                          ? selectedCustomPropId
                          : ownedProperties[0];
                        const custom = megaWorld?.propertyCustomizations?.[activePid] || {
                          wallColor: '#f6ead7',
                          layout: 'classic' as HomeLayoutPreset,
                          storageItems: ['Emergency Medkit', 'Spare Ammo Crate'],
                        };
                        return (
                          <>
                            <div>
                              <div className="text-[11px] uppercase tracking-wider text-[#d6b68d] mb-1.5">
                                Paint Interior Walls
                              </div>
                              <div className="grid grid-cols-3 gap-1.5">
                                {HOME_WALL_COLOR_PRESETS.map((c) => (
                                  <button
                                    key={c.hex}
                                    type="button"
                                    onClick={() => props.onCustomizeProperty?.(activePid, { wallColor: c.hex })}
                                    className={`p-2 rounded-lg border text-[10px] font-bold flex items-center gap-1.5 cursor-pointer ${
                                      custom.wallColor === c.hex
                                        ? 'border-[#fbbf24] bg-[#2f2219]'
                                        : 'border-[#e8b86d]/20 bg-[#221913]'
                                    }`}
                                  >
                                    <span
                                      className="w-4 h-4 rounded-full border border-white/40 shrink-0"
                                      style={{ backgroundColor: c.hex }}
                                    />
                                    <span className="truncate">{c.name}</span>
                                  </button>
                                ))}
                              </div>
                            </div>

                            <div>
                              <div className="text-[11px] uppercase tracking-wider text-[#d6b68d] mb-1.5">
                                Room Layout &amp; Finish Theme
                              </div>
                              <div className="grid grid-cols-2 gap-1.5">
                                {HOME_LAYOUT_PRESETS.map((lp) => (
                                  <button
                                    key={lp.id}
                                    type="button"
                                    onClick={() => props.onCustomizeProperty?.(activePid, { layout: lp.id })}
                                    className={`p-2 rounded-lg border text-left cursor-pointer ${
                                      custom.layout === lp.id
                                        ? 'border-[#fbbf24] bg-[#2f2219]'
                                        : 'border-[#e8b86d]/20 bg-[#221913]'
                                    }`}
                                  >
                                    <div className="text-xs font-bold text-[#fff6ea]">{lp.label}</div>
                                    <div className="text-[10px] text-[#cbb092]">{lp.description}</div>
                                  </button>
                                ))}
                              </div>
                            </div>

                            <div className="p-3 rounded-xl bg-[#1f1712] border border-[#e8b86d]/25">
                              <div className="text-[11px] font-bold text-[#fbbf24] mb-1">
                                Home Storage Stash ({(megaWorld?.homeStorage || []).length} items)
                              </div>
                              <div className="flex flex-wrap gap-1">
                                {(megaWorld?.homeStorage || []).map((it: string, idx: number) => (
                                  <span
                                    key={idx}
                                    className="px-2 py-0.5 rounded bg-[#2d2119] text-[10px] text-[#f5e6d3]"
                                  >
                                    {it}
                                  </span>
                                ))}
                              </div>
                            </div>
                          </>
                        );
                      })()}
                    </>
                  )}
                </div>
              )}

              {propTab === 'furniture' &&
                FURNITURE_CATALOG.map((f) => {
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

          {/* WEAPON SHOP & UPGRADES */}
          {openApp === 'weapons' && (
            <div className="flex flex-col gap-2.5" data-testid="phone-weapons-app">
              <div className="p-2.5 rounded-xl bg-[#241a13] border border-[#e8b86d]/30 text-xs flex items-center justify-between">
                <span className="text-[#d6b68d]">Owned Weapons</span>
                <span className="font-display font-bold text-[#fbbf24]">
                  {weapons.length} / {WEAPON_CATALOG.length}
                </span>
              </div>

              {WEAPON_CATALOG.map((w) => {
                const owned = ownedWeaponMap.get(w.id);
                const isEquipped = equippedWeapon === w.id;
                const isSuper = Boolean(w.isSuperweapon);
                const upgradeCost = Math.max(400, Math.round(w.price * 0.45 * (owned?.upgradeLevel || 1)));
                return (
                  <div
                    key={w.id}
                    className="p-3 rounded-xl bg-[#221913] border border-[#e8b86d]/25 flex flex-col gap-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-bold text-[#fff6ea] flex items-center gap-1.5 flex-wrap">
                          <span>{w.name}</span>
                          <span className="px-1.5 py-0.5 rounded bg-[#33251c] text-[9px] text-[#fbbf24] uppercase">
                            {w.rarity}
                          </span>
                        </div>
                        <div className="text-[10px] text-[#cbb092] mt-0.5">
                          DMG {Math.round(w.damage * (1 + ((owned?.upgradeLevel || 1) - 1) * 0.2))} · Range {w.range}m
                          {owned && w.clipSize > 0 ? ` · Ammo ${owned.ammoInClip}/${owned.reserveAmmo}` : ''}
                        </div>
                      </div>
                      {owned && (
                        <span className="px-1.5 py-0.5 rounded bg-[#14332b] text-[#5eead4] text-[10px] font-bold shrink-0">
                          Lv {owned.upgradeLevel}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-[#e3cba9]">{w.description}</p>
                    <div className="flex flex-wrap gap-1.5 mt-1">
                      {isSuper ? (
                        narmadaUnlocked ? (
                          <button
                            type="button"
                            onClick={props.onActivateNarmada}
                            className="flex-1 py-1.5 rounded-lg bg-[#0891b2] text-white text-xs font-bold cursor-pointer"
                          >
                            Activate Narmada Pulse
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => props.onStartMission('miss_narmada_unlock')}
                            className="flex-1 py-1.5 rounded-lg bg-[#d97706] text-[#140d08] text-xs font-bold cursor-pointer"
                          >
                            Start Narmada Unlock Mission
                          </button>
                        )
                      ) : owned ? (
                        <>
                          <button
                            type="button"
                            onClick={() => props.onEquipWeapon(w.id)}
                            className={`flex-1 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                              isEquipped
                                ? 'bg-[#0f766e] text-white'
                                : 'bg-[#d97706] text-[#140d08]'
                            }`}
                          >
                            {isEquipped ? 'Equipped' : 'Equip'}
                          </button>
                          {w.ammoPrice > 0 && (
                            <button
                              type="button"
                              onClick={() => props.onBuyAmmo(w.id)}
                              className="px-2.5 py-1.5 rounded-lg bg-[#2d2119] text-[#86efac] text-[11px] font-semibold cursor-pointer"
                            >
                              +Ammo ₹{w.ammoPrice}
                            </button>
                          )}
                          {owned.upgradeLevel < 3 && (
                            <button
                              type="button"
                              onClick={() => props.onUpgradeWeapon(w.id)}
                              className="px-2.5 py-1.5 rounded-lg bg-[#3b2214] text-[#fbbf24] text-[11px] font-semibold cursor-pointer"
                            >
                              Up Lv{owned.upgradeLevel + 1} (₹{upgradeCost.toLocaleString('en-IN')})
                            </button>
                          )}
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => props.onBuyWeapon(w.id)}
                          className="flex-1 py-1.5 rounded-lg bg-[#b91c1c] hover:bg-[#dc2626] text-white text-xs font-bold cursor-pointer"
                        >
                          Buy Weapon · ₹{w.price.toLocaleString('en-IN')}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* MEDICAL, ARMOR & PROTECTION */}
          {openApp === 'medical' && (
            <div className="flex flex-col gap-2.5" data-testid="phone-medical-app">
              <div className="p-3 rounded-xl bg-[#112622] border border-[#2dd4bf]/40 grid grid-cols-2 gap-2 text-xs">
                <div>
                  <div className="text-[10px] uppercase text-[#99f6e4]">Health</div>
                  <div className="font-display font-bold text-base text-[#fca5a5]">{Math.round(health)}%</div>
                </div>
                <div>
                  <div className="text-[10px] uppercase text-[#99f6e4]">Body Armor</div>
                  <div className="font-display font-bold text-base text-[#7dd3fc]">{Math.round(armor)}%</div>
                </div>
                <div>
                  <div className="text-[10px] uppercase text-[#99f6e4]">Tactical Helmet</div>
                  <div className="font-display font-bold text-sm text-[#bae6fd]">
                    {helmetDurability > 0 ? `${Math.round(helmetDurability)}%` : 'None'}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] uppercase text-[#99f6e4]">Protection Tier</div>
                  <div className="font-display font-bold text-sm text-[#e9d5ff]">Level {protectionLevel} / 3</div>
                </div>
              </div>

              {MEDICAL_CATALOG.map((item) => {
                const maxed = item.id === 'protection_upgrade' && protectionLevel >= 3;
                return (
                  <div
                    key={item.id}
                    className="p-3 rounded-xl bg-[#221913] border border-[#e8b86d]/25 flex flex-col gap-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#fff6ea]">{item.name}</span>
                      <span className="text-xs font-bold text-[#fbbf24] tabular-nums">
                        {maxed ? 'MAXED' : `₹${item.price.toLocaleString('en-IN')}`}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#e3cba9]">{item.description}</p>
                    <button
                      type="button"
                      disabled={maxed}
                      onClick={() => props.onBuyMedicalItem(item.id)}
                      className={`mt-1 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                        maxed
                          ? 'bg-[#2c221b] text-[#94a3b8] cursor-default'
                          : 'bg-[#059669] hover:bg-[#10b981] text-white'
                      }`}
                    >
                      {maxed ? 'Maximum Level Reached' : `Purchase · ₹${item.price.toLocaleString('en-IN')}`}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {/* CITY DOMINATION & TERRITORY CONTROL */}
          {openApp === 'territory' && (
            <div className="flex flex-col gap-2.5" data-testid="phone-territory-app">
              <div className="p-3 rounded-xl bg-[#2a1911] border border-[#fb923c]/50 flex items-center justify-between gap-2">
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-[#fdba74]">
                    Indrapur Control ({ownedDistrictCount} / {territories.length})
                  </div>
                  <div className="font-display font-bold text-lg text-[#fbbf24] tabular-nums">
                    ₹{hourlyTribute.toLocaleString('en-IN')} / cycle
                  </div>
                </div>
                <button
                  type="button"
                  onClick={props.onCollectTribute}
                  className="px-3 py-2 rounded-lg bg-[#ea580c] hover:bg-[#f97316] text-white text-xs font-bold cursor-pointer"
                >
                  Collect Tribute
                </button>
              </div>

              {territories.map((t) => {
                const isPlayer = t.owner === 'player';
                return (
                  <div
                    key={t.id}
                    className="p-3 rounded-xl bg-[#221913] border border-[#e8b86d]/25 flex flex-col gap-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-bold text-[#fff6ea] flex items-center gap-1.5 flex-wrap">
                          <span>{t.name}</span>
                          {t.hasHq && (
                            <span className="px-1.5 py-0.5 rounded bg-[#fbbf24] text-[#140d08] text-[9px] font-black">
                              HQ
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-[#cbb092]">
                          {isPlayer ? organizationName : `Rival: ${t.rivalName}`} · Police: {t.policePresence}
                        </div>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                          isPlayer
                            ? 'bg-[#14532d] text-[#86efac]'
                            : t.owner === 'rival'
                              ? 'bg-[#451a1a] text-[#fca5a5]'
                              : 'bg-[#33251c] text-[#fde68a]'
                        }`}
                      >
                        {t.owner}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-[#e3cba9]">
                      <span>Influence {t.influence}% · Security Lv {t.securityLevel}/3</span>
                      <span className="font-bold text-[#fbbf24] tabular-nums">₹{t.hourlyIncome}</span>
                    </div>

                    <div className="flex gap-1.5 mt-1">
                      {isPlayer ? (
                        <>
                          <button
                            type="button"
                            disabled={t.securityLevel >= 3}
                            onClick={() => props.onUpgradeTerritorySecurity(t.id)}
                            className={`flex-1 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer ${
                              t.securityLevel >= 3
                                ? 'bg-[#2c221b] text-[#94a3b8]'
                                : 'bg-[#0f766e] text-white'
                            }`}
                          >
                            {t.securityLevel >= 3 ? 'Max Security' : 'Security +1 (₹2,000)'}
                          </button>
                          {!t.hasHq && (
                            <button
                              type="button"
                              onClick={() => props.onSetTerritoryHq(t.id)}
                              className="px-2.5 py-1.5 rounded-lg bg-[#d97706] text-[#140d08] text-[11px] font-bold cursor-pointer"
                            >
                              Set HQ (₹3,500)
                            </button>
                          )}
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => props.onLaunchDistrictTakeover(t.id)}
                          className="flex-1 py-1.5 rounded-lg bg-[#dc2626] hover:bg-[#ef4444] text-white text-xs font-bold cursor-pointer"
                        >
                          Launch Takeover Mission
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* POLITICS, PUBLIC BUDGETS & 3D CITY DEVELOPMENT */}
          {openApp === 'politics' && (
            <div className="flex flex-col gap-3" data-testid="phone-politics-app">
              <div className="p-3 rounded-xl bg-[#1b1c36] border border-[#818cf8]/50 flex flex-col gap-1">
                <div className="text-[10px] uppercase tracking-wider text-[#a5b4fc]">
                  Indrapur Vidhan Bhavan (City Hall)
                </div>
                <div className="font-display font-bold text-base text-white">
                  {politics.mayorName} {politics.playerIsMayor ? '(YOU)' : ''}
                </div>
                <div className="text-xs text-[#c7d2fe]">
                  Ruling: <strong>{politics.rulingParty}</strong> · Seats: {politics.councilSeats}/12
                </div>
                <div className="text-[11px] text-[#a5b4fc]">
                  Your Party: <strong className="text-white">{politics.playerParty}</strong>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-1.5 text-center">
                <div className="p-2 rounded-xl bg-[#221913] border border-[#e8b86d]/25">
                  <div className="text-[9px] uppercase text-[#cbb092]">Public Rep</div>
                  <div className="font-display font-bold text-sm text-[#4ade80]">{politics.publicReputation}%</div>
                </div>
                <div className="p-2 rounded-xl bg-[#221913] border border-[#e8b86d]/25">
                  <div className="text-[9px] uppercase text-[#cbb092]">Influence</div>
                  <div className="font-display font-bold text-sm text-[#fbbf24]">{politics.politicalInfluence}%</div>
                </div>
                <div className="p-2 rounded-xl bg-[#221913] border border-[#e8b86d]/25">
                  <div className="text-[9px] uppercase text-[#cbb092]">Police Comm.</div>
                  <div className="font-display font-bold text-sm text-[#7dd3fc]">
                    {politics.policeCommissionerOpinion}%
                  </div>
                </div>
              </div>

              {/* Dynamic City State & Citizen Mood */}
              <div className="p-2.5 rounded-xl bg-[#221913] border border-[#e8b86d]/25 grid grid-cols-2 gap-2 text-xs">
                <div>
                  <div className="text-[9px] uppercase text-[#cbb092]">Citizen Mood</div>
                  <div className="font-bold text-[#4ade80]" data-testid="politics-citizen-mood">
                    {worldSim.citizenMood}
                  </div>
                </div>
                <div>
                  <div className="text-[9px] uppercase text-[#cbb092]">City Dev Index</div>
                  <div className="font-bold text-[#fbbf24] tabular-nums">
                    {worldSim.cityDevelopmentIndex} / 100
                  </div>
                </div>
                <div>
                  <div className="text-[9px] uppercase text-[#cbb092]">Population</div>
                  <div className="font-bold text-[#fff6ea] tabular-nums">
                    {worldSim.cityPopulation.toLocaleString('en-IN')}
                  </div>
                </div>
                <div>
                  <div className="text-[9px] uppercase text-[#cbb092]">Public Treasury</div>
                  <div className="font-bold text-[#7dd3fc] tabular-nums">
                    ₹{worldSim.publicBudget.toLocaleString('en-IN')}
                  </div>
                </div>
              </div>

              {/* Create Custom Political Party */}
              <div className="p-2.5 rounded-xl bg-[#221913] border border-[#818cf8]/35 flex flex-col gap-2">
                <div className="text-[11px] uppercase tracking-wider text-[#a5b4fc] font-bold">
                  Found Your Own Political Party
                </div>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    data-testid="custom-party-input"
                    value={customPartyDraft}
                    onChange={(e) => setCustomPartyDraft(e.target.value)}
                    placeholder="e.g. Indrapur Vikas Sena..."
                    aria-label="Custom political party name"
                    className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#150f0c] border border-[#818cf8]/40 text-xs text-white"
                  />
                  <button
                    type="button"
                    data-testid="create-party-btn"
                    onClick={() => {
                      if (!customPartyDraft.trim()) return;
                      props.onCreatePoliticalParty(customPartyDraft.trim());
                      setCustomPartyDraft('');
                    }}
                    className="px-3 py-1.5 rounded-lg bg-[#4f46e5] hover:bg-[#6366f1] text-white text-xs font-bold cursor-pointer shrink-0"
                  >
                    Create
                  </button>
                </div>
                <div className="flex flex-col gap-1">
                  {POLITICAL_PARTIES.map((party) => (
                    <button
                      key={party}
                      type="button"
                      onClick={() => props.onSelectParty(party)}
                      className={`p-1.5 rounded-lg text-left text-[11px] font-semibold border cursor-pointer ${
                        politics.playerParty === party
                          ? 'bg-[#312e81] border-[#818cf8] text-white'
                          : 'bg-[#1a130e] border-[#e8b86d]/20 text-[#e8d5bd]'
                      }`}
                    >
                      {party} {politics.playerParty === party ? '✓' : ''}
                    </button>
                  ))}
                </div>
              </div>

              {/* Campaigning & Elections */}
              <div className="flex flex-col gap-1.5">
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    data-testid="give-speech-btn"
                    onClick={props.onGivePublicSpeech}
                    className="py-2 px-2 rounded-xl bg-[#0f766e] hover:bg-[#14b8a6] text-white text-[11px] font-bold cursor-pointer"
                  >
                    Public Speech ({worldSim.speechesGiven})
                  </button>
                  <button
                    type="button"
                    data-testid="campaign-district-btn"
                    onClick={props.onCampaignDistrict}
                    className="py-2 px-2 rounded-xl bg-[#b45309] hover:bg-[#d97706] text-white text-[11px] font-bold cursor-pointer"
                  >
                    Campaign Ward ({worldSim.districtsCampaigned.length})
                  </button>
                </div>
                <button
                  type="button"
                  onClick={props.onRunElection}
                  className="py-2 rounded-xl bg-[#4f46e5] hover:bg-[#6366f1] text-white text-xs font-bold uppercase tracking-wide cursor-pointer"
                >
                  Run Mayoral Election Campaign (₹3,000)
                </button>
                <button
                  type="button"
                  onClick={() => props.onStartMission('miss_political_rally')}
                  className="py-2 rounded-xl bg-[#d97706] text-[#140d08] text-xs font-bold uppercase tracking-wide cursor-pointer"
                >
                  Start Political Rally Mission (+Rep &amp; Influence)
                </button>
              </div>

              {/* Public Budget Allocation */}
              <div className="p-2.5 rounded-xl bg-[#221913] border border-[#e8b86d]/25 flex flex-col gap-1.5">
                <div className="text-[11px] uppercase tracking-wider text-[#d6b68d] font-bold">
                  Public Budget Allocation
                </div>
                {(
                  [
                    { key: 'infrastructure', label: 'Infrastructure' },
                    { key: 'policing', label: 'Policing' },
                    { key: 'welfare', label: 'Welfare' },
                    { key: 'greenEnergy', label: 'Green Energy' },
                  ] as const
                ).map((item) => (
                  <div key={item.key} className="flex items-center justify-between gap-2 text-xs">
                    <span className="text-[#e3cba9] w-24">{item.label}</span>
                    <div className="flex-1 h-1.5 rounded bg-[#140f0c] overflow-hidden">
                      <div
                        className="h-full bg-[#818cf8]"
                        style={{ width: `${Math.min(100, worldSim.budgetAllocation[item.key] * 1.6)}%` }}
                      />
                    </div>
                    <span className="text-[11px] font-bold text-[#fbbf24] tabular-nums w-8 text-right">
                      {worldSim.budgetAllocation[item.key]}%
                    </span>
                    <button
                      type="button"
                      onClick={() => props.onUpdateBudget(item.key, -5)}
                      className="w-6 h-6 rounded bg-[#2d2119] text-white text-xs font-bold cursor-pointer"
                    >
                      -
                    </button>
                    <button
                      type="button"
                      onClick={() => props.onUpdateBudget(item.key, 5)}
                      className="w-6 h-6 rounded bg-[#4f46e5] text-white text-xs font-bold cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                ))}
              </div>

              {/* 3D City Construction & Development Projects */}
              <div className="flex flex-col gap-2">
                <div className="text-[11px] uppercase tracking-wider text-[#fbbf24] font-bold">
                  3D City Construction Projects
                </div>
                {worldSim.constructionProjects.map((proj) => (
                  <div
                    key={proj.id}
                    data-testid={`construction-card-${proj.id}`}
                    className="p-2.5 rounded-xl bg-[#221913] border border-[#e8b86d]/25 flex flex-col gap-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-bold text-[#fff6ea]">{proj.name}</div>
                        <div className="text-[10px] text-[#cbb092]">{proj.district}</div>
                      </div>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase shrink-0 ${
                          proj.status === 'completed'
                            ? 'bg-[#14532d] text-[#86efac]'
                            : proj.status === 'building'
                              ? 'bg-[#3b2214] text-[#fcd34d]'
                              : 'bg-[#2d2119] text-[#cbd5e1]'
                        }`}
                      >
                        {proj.status} {proj.progress}%
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[#140f0c] overflow-hidden">
                      <div
                        className={`h-full ${proj.status === 'completed' ? 'bg-[#22c55e]' : 'bg-[#f59e0b]'}`}
                        style={{ width: `${proj.progress}%` }}
                      />
                    </div>
                    <p className="text-[10px] text-[#e3cba9]">{proj.description}</p>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => props.onSetWaypoint(proj.x, proj.z, proj.name, false)}
                        className="px-2.5 py-1.5 rounded-lg bg-[#33251c] text-[#fde68a] text-[10px] font-bold cursor-pointer"
                      >
                        GPS
                      </button>
                      <button
                        type="button"
                        data-testid={`fund-project-${proj.id}`}
                        disabled={proj.status === 'completed'}
                        onClick={() => props.onFundConstruction(proj.id)}
                        className={`flex-1 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer ${
                          proj.status === 'completed'
                            ? 'bg-[#14332b] text-[#6ee7b7]'
                            : proj.status === 'building'
                              ? 'bg-[#d97706] text-[#140d08]'
                              : 'bg-[#0f766e] text-white'
                        }`}
                      >
                        {proj.status === 'completed'
                          ? 'Built in 3D World ✓'
                          : proj.status === 'building'
                            ? 'Boost Build +35% (₹2,500)'
                            : `Fund Construction (₹${proj.cost.toLocaleString('en-IN')})`}
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div>
                <div className="text-[11px] uppercase tracking-wider text-[#d6b68d] mb-1.5">
                  Civic Council Decisions
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => props.onPoliticalPolicy('tax_cut')}
                    className={`p-2 rounded-lg text-[11px] font-bold border cursor-pointer ${
                      politics.taxDiscountActive
                        ? 'bg-[#14532d] border-[#4ade80] text-[#bbf7d0]'
                        : 'bg-[#221913] border-[#e8b86d]/25 text-[#fde68a]'
                    }`}
                  >
                    Business Tax Cut (+25% Tribute)
                  </button>
                  <button
                    type="button"
                    onClick={() => props.onPoliticalPolicy('patrol_surge')}
                    className={`p-2 rounded-lg text-[11px] font-bold border cursor-pointer ${
                      politics.patrolSurgeActive
                        ? 'bg-[#1e3a8a] border-[#60a5fa] text-[#bfdbfe]'
                        : 'bg-[#221913] border-[#e8b86d]/25 text-[#bae6fd]'
                    }`}
                  >
                    Police Commissioner Grant (+15% Comm.)
                  </button>
                  <button
                    type="button"
                    onClick={() => props.onPoliticalPolicy('festival')}
                    className={`p-2 rounded-lg text-[11px] font-bold border cursor-pointer ${
                      politics.festivalActive
                        ? 'bg-[#7c2d12] border-[#fb923c] text-[#fed7aa]'
                        : 'bg-[#221913] border-[#e8b86d]/25 text-[#fdba74]'
                    }`}
                  >
                    Indrapur Utsav Festival (+15% Rep)
                  </button>
                  <button
                    type="button"
                    onClick={() => props.onPoliticalPolicy('fund_rebuild')}
                    className="p-2 rounded-lg text-[11px] font-bold border bg-[#064e3b] border-[#34d399]/50 text-[#a7f3d0] cursor-pointer"
                  >
                    {destruction.buildingsCollapsed > 0
                      ? `Rebuild City (${destruction.buildingsCollapsed} Collapsed)`
                      : 'Civic Infrastructure Check'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ORGANIZATION & PARTNER RECRUITMENT */}
          {openApp === 'organization' && (
            <div className="flex flex-col gap-3" data-testid="phone-organization-app">
              <div className="p-3 rounded-xl bg-[#271538] border border-[#c084fc]/50 flex flex-col gap-2">
                <div className="text-[10px] uppercase tracking-wider text-[#d8b4fe]">
                  Your Organization HQ · {orgMembers.length} Partners
                </div>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={orgNameDraft}
                    onChange={(e) => setOrgNameDraft(e.target.value)}
                    aria-label="Organization name"
                    className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#140d1d] border border-[#c084fc]/40 text-xs text-white"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (orgNameDraft.trim()) props.onRenameOrg(orgNameDraft.trim());
                    }}
                    className="px-3 py-1.5 rounded-lg bg-[#9333ea] text-white text-xs font-bold cursor-pointer"
                  >
                    Rename
                  </button>
                </div>
                <button
                  type="button"
                  onClick={props.onDispatchOrgOp}
                  className="py-2 rounded-lg bg-[#d97706] text-[#140d08] text-xs font-bold uppercase cursor-pointer"
                >
                  Dispatch Syndicate Operation (+₹1,200 & Influence)
                </button>
              </div>

              <div className="flex flex-col gap-2">
                <div className="text-[11px] uppercase tracking-wider text-[#fbbf24] font-bold">
                  Active Roster
                </div>
                {orgMembers.map((m) => (
                  <div
                    key={m.id}
                    className="p-2.5 rounded-xl bg-[#221913] border border-[#e8b86d]/25 flex flex-col gap-1.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#fff6ea]">{m.name}</span>
                      <span className="text-[10px] font-bold text-[#4ade80]">Loyalty {m.loyalty}%</span>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {ORG_ROLES.map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => props.onChangeMemberRole(m.id, r)}
                          className={`px-2 py-0.5 rounded text-[10px] font-semibold cursor-pointer ${
                            m.role === r
                              ? 'bg-[#7e22ce] text-white'
                              : 'bg-[#2f231b] text-[#cbb092]'
                          }`}
                        >
                          {r}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex flex-col gap-1.5">
                <div className="text-[11px] uppercase tracking-wider text-[#d6b68d]">
                  Recruit City Contacts
                </div>
                {companions
                  .filter((c) => !orgMembers.some((m) => m.id === c.id))
                  .map((c) => (
                    <div
                      key={c.id}
                      className="p-2.5 rounded-xl bg-[#221913] border border-[#e8b86d]/25 flex items-center justify-between gap-2"
                    >
                      <div>
                        <div className="text-xs font-bold text-[#fff6ea]">{c.name}</div>
                        <div className="text-[10px] text-[#cbb092]">{c.role} · Affinity {c.affinity}%</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => props.onRecruitCompanionToOrg(c.id)}
                        className="px-2.5 py-1.5 rounded-lg bg-[#0f766e] text-white text-[11px] font-bold cursor-pointer shrink-0"
                      >
                        Recruit (₹1,000)
                      </button>
                    </div>
                  ))}
              </div>
            </div>
          )}

          {/* INTEL FILES: CLEARANCE LEVEL, 16 SECRET LOCATIONS & 12 CLASSIFIED DOCUMENTS */}
          {openApp === 'intel' && (
            <div className="flex flex-col gap-2.5" data-testid="phone-intel-app">
              <div className="p-3 rounded-xl bg-[#0b1f29] border border-cyan-400/50 flex items-center justify-between gap-2">
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-cyan-300 font-bold">
                    Security Clearance Card
                  </div>
                  <div className="font-display font-black text-base text-white">
                    LEVEL {megaWorld?.clearanceLevel ?? 0} / 4
                  </div>
                  <div className="text-[10px] text-cyan-200/80">
                    Discovered: {(megaWorld?.discoveredSecrets || []).length}/{SECRET_LOCATIONS.length} Sites ·{' '}
                    {(megaWorld?.collectedDocuments || []).length}/{CLASSIFIED_DOCUMENTS.length} Files
                  </div>
                </div>
                {(megaWorld?.clearanceLevel ?? 0) < 4 && (
                  <button
                    type="button"
                    data-testid="upgrade-clearance-btn"
                    onClick={() => props.onUpgradeClearance?.()}
                    className="px-2.5 py-1.5 rounded-lg bg-cyan-500 text-stone-950 text-[10px] font-black uppercase cursor-pointer shrink-0"
                  >
                    Upgrade Lv.{(megaWorld?.clearanceLevel ?? 0) + 1} (₹{(((megaWorld?.clearanceLevel ?? 0) + 1) * 4500).toLocaleString('en-IN')})
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setIntelTab('sites')}
                  className={`py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                    intelTab === 'sites' ? 'bg-cyan-600 text-white' : 'bg-[#261c15] text-[#e8d5bd]'
                  }`}
                >
                  16 Secret Sites
                </button>
                <button
                  type="button"
                  onClick={() => setIntelTab('docs')}
                  className={`py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                    intelTab === 'docs' ? 'bg-cyan-600 text-white' : 'bg-[#261c15] text-[#e8d5bd]'
                  }`}
                >
                  Dossiers ({(megaWorld?.collectedDocuments || []).length}/{CLASSIFIED_DOCUMENTS.length})
                </button>
              </div>

              {intelTab === 'sites' ? (
                SECRET_LOCATIONS.map((sec) => {
                  const found = (megaWorld?.discoveredSecrets || []).includes(sec.id);
                  const unlocked = (megaWorld?.clearanceLevel ?? 0) >= sec.requiredClearance;
                  return (
                    <div
                      key={sec.id}
                      className="p-2.5 rounded-xl bg-[#181f26] border border-cyan-500/30 flex flex-col gap-1.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-xs font-bold text-white flex items-center gap-1.5 flex-wrap">
                            <span>{sec.name}</span>
                            <span
                              className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${
                                sec.category === 'alien'
                                  ? 'bg-cyan-500/25 text-cyan-200'
                                  : sec.category === 'moon_fiction'
                                    ? 'bg-amber-500/25 text-amber-200'
                                    : 'bg-red-500/25 text-red-200'
                              }`}
                            >
                              {sec.category === 'moon_fiction' ? 'Fictional Lore' : `Lv.${sec.requiredClearance}`}
                            </span>
                          </div>
                          <div className="text-[10px] text-stone-400">
                            {sec.securityLevel} Security · {found ? 'Discovered' : 'Signal Tracked'}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            props.onSetWaypoint(sec.x, sec.z + 16, sec.name, true);
                            onClose();
                          }}
                          className="px-2 py-1 rounded bg-cyan-600 text-white text-[10px] font-bold cursor-pointer shrink-0"
                        >
                          Travel
                        </button>
                      </div>
                      <p className="text-[11px] text-stone-300">{sec.description}</p>
                      <div className="text-[10px] text-amber-300">
                        {unlocked
                          ? 'Access Authorized — Approach entrance to enter underground lab'
                          : `Requires Clearance Lv.${sec.requiredClearance} (Complete Alien/Secret Missions or upgrade card)`}
                      </div>
                    </div>
                  );
                })
              ) : (
                CLASSIFIED_DOCUMENTS.map((doc) => {
                  const collected = (megaWorld?.collectedDocuments || []).includes(doc.id);
                  return (
                    <div
                      key={doc.id}
                      className={`p-3 rounded-xl border flex flex-col gap-1 ${
                        collected ? 'bg-[#122629] border-cyan-400/45' : 'bg-[#1f1916] border-stone-700/60 opacity-75'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-amber-200">{doc.code} · {doc.title}</span>
                        <span className="text-[9px] uppercase font-bold px-1.5 py-0.5 rounded bg-stone-800 text-cyan-300">
                          {collected ? 'DECRYPTED' : 'ENCRYPTED'}
                        </span>
                      </div>
                      <p className="text-[11px] text-stone-300 leading-relaxed">
                        {collected
                          ? doc.body
                          : `Visit facility (${SECRET_LOCATIONS.find((s) => s.id === doc.locationId)?.name || doc.locationId}) to decrypt this dossier.`}
                      </p>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* 6 INDEPENDENT CITY GOVERNMENTS & TRANSPORT NETWORK */}
          {openApp === 'cities' && (
            <div className="flex flex-col gap-2.5" data-testid="phone-cities-app">
              <div className="p-2.5 rounded-xl bg-[#1b1a2e] border border-indigo-400/40 text-xs text-indigo-100">
                Each major city across Indrapur Pradesh runs its own municipal government, police force, emergency services &amp; local reputation.
              </div>
              {CITY_GOVERNMENTS.map((city) => {
                const rep = megaWorld?.cityReputations?.[city.id] ?? 50;
                return (
                  <div
                    key={city.id}
                    className="p-3 rounded-xl bg-[#221913] border border-[#e8b86d]/30 flex flex-col gap-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-bold text-[#fff6ea]">{city.name}</div>
                        <div className="text-[10px] text-[#cbb092]">
                          {city.mayorName} · {city.economyTier} Economy
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          props.onSetWaypoint(city.x, city.z + 12, city.name, true);
                          onClose();
                        }}
                        className="px-2.5 py-1 rounded-lg bg-indigo-600 text-white text-[10px] font-bold cursor-pointer shrink-0"
                      >
                        Express Go
                      </button>
                    </div>
                    <div className="text-[10px] text-cyan-300">
                      Police: {city.policeForceName} ({city.policeCommissioner})
                    </div>
                    <div className="text-[10px] text-stone-300">
                      Services: {city.hospitalName} · {city.fireStationName}
                    </div>
                    <div className="flex flex-wrap gap-1 text-[9px]">
                      {city.hasAirport && <span className="px-1.5 py-0.5 rounded bg-sky-900 text-sky-200">Airport</span>}
                      {city.hasRailway && <span className="px-1.5 py-0.5 rounded bg-amber-900 text-amber-200">Rail</span>}
                      {city.hasHarbour && <span className="px-1.5 py-0.5 rounded bg-teal-900 text-teal-200">Harbour</span>}
                      <span className="ml-auto font-bold text-[#4ade80]">Local Rep {rep}/100</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
