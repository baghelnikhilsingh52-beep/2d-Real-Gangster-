import React, { useState } from 'react';
import {
  Crosshair,
  Flame,
  Hand,
  Lock,
  ShieldAlert,
  ShoppingBag,
  Sparkles,
  Swords,
  Target,
  X,
  Zap,
} from 'lucide-react';
import { OwnedWeaponState, WeaponCategory, WeaponDefinition, WeaponId, WeaponRarity } from '../game/types';
import { WEAPON_CATALOG } from '../game/worldData';

interface WeaponWheelModalProps {
  equippedWeapon: WeaponId;
  ownedWeapons: OwnedWeaponState[];
  narmadaUnlocked: boolean;
  onSelectWeapon: (weaponId: WeaponId) => void;
  onActivateNarmada: () => void;
  onLaunchNarmadaUnlockMission: () => void;
  onOpenWeaponShop: () => void;
  onClose: () => void;
}

const RARITY_STYLES: Record<WeaponRarity, string> = {
  Common: 'border-stone-500/70 text-stone-200',
  Rare: 'border-sky-400/80 text-sky-300',
  Epic: 'border-purple-400/85 text-purple-300',
  Legendary: 'border-amber-400/90 text-amber-300',
  Mythic: 'border-cyan-300/95 text-cyan-200',
};

type FilterTab = 'all' | WeaponCategory;

const FILTER_TABS: { id: FilterTab; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'melee', label: 'Melee' },
  { id: 'handgun', label: 'Handguns' },
  { id: 'rifle', label: 'Rifles' },
  { id: 'heavy', label: 'Heavy' },
  { id: 'throwable', label: 'Throwables' },
  { id: 'futuristic', label: 'Futuristic' },
  { id: 'superweapon', label: 'Special' },
];

const WeaponSilhouette: React.FC<{ weapon: WeaponDefinition; className?: string }> = ({
  weapon,
  className = 'w-8 h-8',
}) => {
  if (weapon.isSuperweapon) return <Zap className={`${className} text-cyan-300`} />;
  if (weapon.id === 'fists') return <Hand className={`${className} text-amber-300`} />;
  if (weapon.category === 'melee') return <Swords className={`${className} text-amber-200`} />;
  if (weapon.category === 'handgun') {
    return (
      <svg viewBox="0 0 32 20" className={className} fill="none" stroke="currentColor" strokeWidth="2.2">
        <path d="M4 6h19v5H13l-2 7H6l2-7H4V6z" fill="currentColor" fillOpacity="0.22" />
        <line x1="23" y1="8.5" x2="28" y2="8.5" />
      </svg>
    );
  }
  if (weapon.category === 'rifle') {
    return (
      <svg viewBox="0 0 36 20" className={className} fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M3 8h24v4H18l-2 5h-4l1-5H3V8z" fill="currentColor" fillOpacity="0.22" />
        <line x1="27" y1="9.5" x2="34" y2="9.5" />
        <rect x="11" y="4.5" width="7" height="3" rx="0.8" />
      </svg>
    );
  }
  if (weapon.category === 'heavy') {
    return (
      <svg viewBox="0 0 36 20" className={className} fill="none" stroke="currentColor" strokeWidth="2">
        <rect x="4" y="6" width="24" height="7" rx="2" fill="currentColor" fillOpacity="0.24" />
        <path d="M28 7.5l5-1.5v7l-5-1.5" />
        <line x1="12" y1="13" x2="10" y2="18" />
      </svg>
    );
  }
  if (weapon.category === 'futuristic') return <Sparkles className={`${className} text-cyan-300`} />;
  return <Target className={`${className} text-emerald-300`} />;
};

export const WeaponWheelModal: React.FC<WeaponWheelModalProps> = ({
  equippedWeapon,
  ownedWeapons,
  narmadaUnlocked,
  onSelectWeapon,
  onActivateNarmada,
  onLaunchNarmadaUnlockMission,
  onOpenWeaponShop,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<FilterTab>('all');
  const ownedMap = new Map(ownedWeapons.map((w) => [w.id, w]));
  const selectedDef = WEAPON_CATALOG.find((w) => w.id === equippedWeapon) || WEAPON_CATALOG[0];
  const selectedOwned = ownedMap.get(equippedWeapon);

  const visibleWeapons =
    activeTab === 'all' ? WEAPON_CATALOG : WEAPON_CATALOG.filter((w) => w.category === activeTab);

  return (
    <div
      data-testid="weapon-wheel-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl border-2 border-amber-500/60 bg-[#140f0c] text-stone-100 shadow-2xl p-4 sm:p-5"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-stone-800">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-400/60 flex items-center justify-center text-amber-300">
              <Crosshair className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-extrabold tracking-wide text-amber-100">
                INDRAPUR WEAPON INVENTORY
              </h2>
              <p className="text-[11px] text-stone-400">
                Tap any unlocked weapon to equip instantly • Press Q anytime
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenWeaponShop();
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-stone-950 font-bold text-xs transition-colors cursor-pointer"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              Buy & Upgrade
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Weapon Inventory"
              className="p-2 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-200 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Equipped Spotlight Card */}
        <div className="mt-3 p-3 rounded-xl bg-stone-900/95 border border-stone-700/80 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className="w-12 h-12 rounded-xl border border-amber-400/50 bg-[#1d1510] flex items-center justify-center shrink-0"
              style={{ color: selectedDef.accentColor }}
            >
              <WeaponSilhouette weapon={selectedDef} className="w-8 h-8" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm sm:text-base font-extrabold text-amber-200">{selectedDef.name}</span>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-stone-800 border border-stone-600 text-stone-200">
                  {selectedDef.rarity}
                </span>
                {selectedOwned && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40">
                    Lv {selectedOwned.upgradeLevel}
                  </span>
                )}
              </div>
              <p className="text-xs text-stone-300 mt-0.5">{selectedDef.description}</p>
            </div>
          </div>

          <div className="flex items-center gap-4 text-xs">
            <div className="text-right">
              <div className="text-stone-400 text-[10px] uppercase">Power</div>
              <div className="font-bold text-amber-300">
                {Math.round(selectedDef.damage * (1 + ((selectedOwned?.upgradeLevel || 1) - 1) * 0.2))}
              </div>
            </div>
            <div className="text-right">
              <div className="text-stone-400 text-[10px] uppercase">Range</div>
              <div className="font-bold text-stone-100">{selectedDef.range}m</div>
            </div>
            <div className="text-right">
              <div className="text-stone-400 text-[10px] uppercase">Ammo</div>
              <div className="font-bold text-emerald-300 font-mono">
                {selectedDef.clipSize > 0 && selectedOwned
                  ? `${selectedOwned.ammoInClip}/${selectedOwned.reserveAmmo}`
                  : selectedDef.isSuperweapon
                    ? 'PULSE'
                    : 'INF'}
              </div>
            </div>
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div className="mt-3 flex flex-wrap gap-1.5" data-testid="weapon-category-tabs">
          {FILTER_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              data-testid={`weapon-tab-${tab.id}`}
              onClick={() => setActiveTab(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-amber-500 text-stone-950'
                  : 'bg-stone-900 border border-stone-700 text-stone-300 hover:bg-stone-800'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Weapon Slot Grid */}
        <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 gap-2">
          {visibleWeapons.map((w) => {
            const slotNum = WEAPON_CATALOG.findIndex((item) => item.id === w.id) + 1;
            const owned = ownedMap.get(w.id);
            const isSuper = Boolean(w.isSuperweapon);
            const unlocked = isSuper ? narmadaUnlocked : Boolean(owned);
            const active = equippedWeapon === w.id;

            return (
              <button
                key={w.id}
                type="button"
                data-testid={`weapon-slot-${w.id}`}
                onClick={() => {
                  if (isSuper) {
                    if (narmadaUnlocked) {
                      onSelectWeapon(w.id);
                      onClose();
                    } else {
                      onClose();
                      onLaunchNarmadaUnlockMission();
                    }
                    return;
                  }
                  if (owned) {
                    onSelectWeapon(w.id);
                    onClose();
                  } else {
                    onClose();
                    onOpenWeaponShop();
                  }
                }}
                className={`text-left p-2.5 rounded-xl border transition-all cursor-pointer ${
                  isSuper ? 'col-span-2 sm:col-span-3 ' : ''
                }${
                  active
                    ? 'bg-amber-500/20 border-amber-400 ring-1 ring-amber-400'
                    : unlocked
                      ? `bg-stone-900/90 hover:bg-stone-800/95 ${RARITY_STYLES[w.rarity]}`
                      : 'bg-stone-950/85 border-stone-800/90 text-stone-500 hover:border-stone-700'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <div
                      className="w-8 h-8 rounded-lg bg-stone-950/90 border border-stone-800 flex items-center justify-center shrink-0"
                      style={{ color: unlocked ? w.accentColor : '#57534e' }}
                    >
                      <WeaponSilhouette weapon={w} className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold truncate text-stone-100">{w.name}</div>
                      <div className="text-[10px] uppercase tracking-wider text-stone-400">
                        #{slotNum} · {w.category}
                      </div>
                    </div>
                  </div>
                  {!unlocked ? (
                    <Lock className="w-3.5 h-3.5 shrink-0 text-stone-500" />
                  ) : active ? (
                    <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-amber-400 text-stone-950 shrink-0">
                      EQP
                    </span>
                  ) : null}
                </div>

                <div className="mt-2 flex items-center justify-between text-[10px] border-t border-stone-800/80 pt-1.5">
                  <span className="text-stone-400">DMG {w.damage}</span>
                  {unlocked ? (
                    w.clipSize > 0 && owned ? (
                      <span className="font-mono font-bold text-emerald-300">
                        {owned.ammoInClip}/{owned.reserveAmmo}
                      </span>
                    ) : isSuper ? (
                      <span className="font-bold text-cyan-300">READY</span>
                    ) : (
                      <span className="font-bold text-amber-300">Lv{owned?.upgradeLevel || 1}</span>
                    )
                  ) : isSuper ? (
                    <span className="font-bold text-amber-400">Unlock Mission</span>
                  ) : (
                    <span className="font-bold text-amber-400">₹{w.price.toLocaleString('en-IN')}</span>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {/* Special Fictional NARMADA BOMB Superweapon Bar */}
        <div className="mt-3 p-3 rounded-xl border border-cyan-500/50 bg-[#0b1922] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-cyan-500/20 border border-cyan-400/60 flex items-center justify-center text-cyan-300 shrink-0">
              {narmadaUnlocked ? <Flame className="w-5 h-5" /> : <ShieldAlert className="w-5 h-5" />}
            </div>
            <div>
              <div className="text-xs font-extrabold tracking-wide text-cyan-200">
                NARMADA BOMB (FICTIONAL PULSE SUPERWEAPON)
              </div>
              <p className="text-[11px] text-cyan-100/75">
                {narmadaUnlocked
                  ? 'Unlocked! Triggers a 3-second countdown, shockwave blast, city blackout & Rebuild mission.'
                  : 'Complete the "Project Narmada Pulse" special mission to unlock this fictional superweapon.'}
              </p>
            </div>
          </div>
          {narmadaUnlocked ? (
            <button
              type="button"
              data-testid="activate-narmada-btn"
              onClick={() => {
                onClose();
                onActivateNarmada();
              }}
              className="px-3.5 py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-stone-950 font-black text-xs tracking-wide transition-colors cursor-pointer"
            >
              ACTIVATE NARMADA BOMB
            </button>
          ) : (
            <button
              type="button"
              data-testid="unlock-narmada-mission-btn"
              onClick={() => {
                onClose();
                onLaunchNarmadaUnlockMission();
              }}
              className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-black text-xs tracking-wide transition-colors cursor-pointer"
            >
              START UNLOCK MISSION
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
