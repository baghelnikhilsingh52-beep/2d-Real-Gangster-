import React from 'react';
import { CheckCircle2, Compass, Fuel, Globe2, Moon, Orbit, Rocket, Sparkles, X } from 'lucide-react';
import { HudSnapshot, SpaceLocationId } from '../game/types';
import { SPACE_MISSIONS, SPACECRAFT_PRICE, SPACEPORT_POS } from '../game/worldData';

interface SpaceNavModalProps {
  hud: HudSnapshot;
  cash: number;
  spacecraftUnlocked: boolean;
  completedSpaceMissions: string[];
  onUnlockSpacecraft: () => void;
  onFastTravelSpaceport: () => void;
  onLaunchRocket: () => void;
  onTravelDestination: (dest: SpaceLocationId) => void;
  onRefuelSpacecraft: () => void;
  onReturnToEarth: () => void;
  onClose: () => void;
}

const DESTINATIONS: {
  id: SpaceLocationId;
  name: string;
  altitude: string;
  description: string;
  accent: string;
}[] = [
  {
    id: 'earth_spaceport',
    name: 'ISRA Vikram Spaceport (Earth)',
    altitude: '0 km · Surface',
    description: 'Launchpad, Mission Control Tower & Re-entry Runway in SE Indrapur Pradesh.',
    accent: '#f59e0b',
  },
  {
    id: 'earth_orbit',
    name: 'Low Earth Orbit (Zero-G Flight)',
    altitude: '420 km · Orbit',
    description: 'Pilot Indra-V1 freely in 3D Zero-Gravity overlooking rotating Earth and starfield.',
    accent: '#38bdf8',
  },
  {
    id: 'moon_surface',
    name: '3D Moon Surface (Low-G Moonwalk)',
    altitude: '384,400 km · Lunar',
    description: 'Touch down near the Chandrayaan Lunar Flag and jump high in authentic 1/6th gravity!',
    accent: '#cbd5e1',
  },
  {
    id: 'indra_station',
    name: 'Indra Orbital Space Station',
    altitude: '435 km · Docked',
    description: 'Dock with the rotating orbital habitat and explore 3 pressurized walkable decks!',
    accent: '#22d3ee',
  },
];

export const SpaceNavModal: React.FC<SpaceNavModalProps> = ({
  hud,
  cash,
  spacecraftUnlocked,
  completedSpaceMissions,
  onUnlockSpacecraft,
  onFastTravelSpaceport,
  onLaunchRocket,
  onTravelDestination,
  onRefuelSpacecraft,
  onReturnToEarth,
  onClose,
}) => {
  const inSpace = hud.spacePhase !== 'grounded';

  return (
    <div
      data-testid="space-nav-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-2xl border-2 border-cyan-500/60 bg-[#07111e] text-stone-100 shadow-2xl p-4 sm:p-5 flex flex-col gap-4"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-cyan-900/60">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-cyan-500/20 border border-cyan-400/60 flex items-center justify-center text-cyan-300">
              <Rocket className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-extrabold tracking-wide text-cyan-100">
                ISRA SPACE EXPLORATION & ORBITAL NAVIGATION
              </h2>
              <p className="text-[11px] text-cyan-200/70">
                Indra-V1 Reusable Orbital Shuttle • Earth Orbit • 3D Moon • Indra Space Station
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Space Navigation"
            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-stone-200 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Shuttle Status & Telemetry Banner */}
        <div className="p-3.5 rounded-xl bg-[#0c1c30] border border-cyan-500/40 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <span className="text-sm font-extrabold text-cyan-200">INDRA-V1 ORBITAL SHUTTLE</span>
              <span
                className={`text-[10px] font-black uppercase px-2 py-0.5 rounded ${
                  spacecraftUnlocked
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/50'
                    : 'bg-amber-500/20 text-amber-300 border border-amber-400/50'
                }`}
              >
                {spacecraftUnlocked ? 'FLIGHT READY' : `LOCKED · ₹${SPACECRAFT_PRICE.toLocaleString('en-IN')}`}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-300 font-mono">
              <span>PHASE: {hud.spacePhase.toUpperCase()}</span>
              <span>ALT: {hud.spaceAltitudeKm.toLocaleString('en-IN')} KM</span>
              <span>FUEL: {hud.spaceFuel}%</span>
              <span>SOLAR: {hud.spaceEnergy}%</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!spacecraftUnlocked ? (
              <button
                type="button"
                data-testid="unlock-spacecraft-btn"
                onClick={onUnlockSpacecraft}
                disabled={cash < SPACECRAFT_PRICE}
                className={`px-4 py-2 rounded-xl font-black text-xs uppercase tracking-wide cursor-pointer ${
                  cash >= SPACECRAFT_PRICE
                    ? 'bg-cyan-400 hover:bg-cyan-300 text-stone-950'
                    : 'bg-slate-700 text-slate-400 cursor-not-allowed'
                }`}
              >
                Unlock Shuttle (₹{SPACECRAFT_PRICE.toLocaleString('en-IN')})
              </button>
            ) : (
              <>
                {!inSpace ? (
                  <button
                    type="button"
                    data-testid="space-launch-btn"
                    onClick={() => {
                      onClose();
                      onLaunchRocket();
                    }}
                    className="px-4 py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-stone-950 font-black text-xs uppercase tracking-wide cursor-pointer"
                  >
                    Board & Launch Rocket
                  </button>
                ) : (
                  <button
                    type="button"
                    data-testid="space-return-earth-btn"
                    onClick={() => {
                      onClose();
                      onReturnToEarth();
                    }}
                    className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-stone-950 font-black text-xs uppercase tracking-wide cursor-pointer"
                  >
                    Return to Earth
                  </button>
                )}
                <button
                  type="button"
                  data-testid="space-refuel-btn"
                  onClick={onRefuelSpacecraft}
                  className="flex items-center gap-1 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-cyan-500/40 text-cyan-200 font-bold text-xs cursor-pointer"
                >
                  <Fuel className="w-3.5 h-3.5" />
                  Refuel 100%
                </button>
              </>
            )}

            {!inSpace && (
              <button
                type="button"
                data-testid="space-goto-spaceport-btn"
                onClick={() => {
                  onClose();
                  onFastTravelSpaceport();
                }}
                className="flex items-center gap-1 px-3 py-2 rounded-xl bg-teal-700 hover:bg-teal-600 text-white font-bold text-xs cursor-pointer"
              >
                <Compass className="w-3.5 h-3.5" />
                Go to Spaceport ({SPACEPORT_POS.x}, {SPACEPORT_POS.z})
              </button>
            )}
          </div>
        </div>

        {/* Orbital Destination Cards */}
        <div>
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-cyan-300 mb-2">
            3D Orbital Destinations
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {DESTINATIONS.map((dest) => {
              const isCurrent = hud.spaceLocation === dest.id && (dest.id === 'earth_spaceport' ? !inSpace : inSpace);
              const Icon =
                dest.id === 'earth_spaceport'
                  ? Globe2
                  : dest.id === 'moon_surface'
                    ? Moon
                    : dest.id === 'indra_station'
                      ? Sparkles
                      : Orbit;

              return (
                <div
                  key={dest.id}
                  className={`p-3 rounded-xl border flex flex-col justify-between gap-2 ${
                    isCurrent
                      ? 'bg-cyan-500/15 border-cyan-400'
                      : 'bg-[#0b1829] border-slate-800 hover:border-cyan-700'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Icon className="w-4 h-4 shrink-0" style={{ color: dest.accent }} />
                        <span className="text-xs sm:text-sm font-bold text-stone-100">{dest.name}</span>
                      </div>
                      <span className="text-[10px] font-mono text-cyan-300 shrink-0">{dest.altitude}</span>
                    </div>
                    <p className="text-[11px] text-slate-300 mt-1">{dest.description}</p>
                  </div>
                  <button
                    type="button"
                    data-testid={`space-dest-${dest.id}`}
                    disabled={!spacecraftUnlocked && dest.id !== 'earth_spaceport'}
                    onClick={() => {
                      onClose();
                      if (dest.id === 'earth_spaceport' && !inSpace) {
                        onFastTravelSpaceport();
                      } else {
                        onTravelDestination(dest.id);
                      }
                    }}
                    className={`w-full py-1.5 rounded-lg text-xs font-bold uppercase tracking-wide cursor-pointer ${
                      !spacecraftUnlocked && dest.id !== 'earth_spaceport'
                        ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                        : isCurrent
                          ? 'bg-emerald-600 text-white'
                          : 'bg-cyan-600 hover:bg-cyan-500 text-white'
                    }`}
                  >
                    {isCurrent
                      ? 'Current Sector'
                      : dest.id === 'earth_spaceport'
                        ? inSpace
                          ? 'Execute Re-Entry'
                          : 'Fast Travel to Launchpad'
                        : 'Launch / Engage Thrusters'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Space Missions & Rewards */}
        <div>
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-amber-300 mb-2">
            ISRA Space Missions ({completedSpaceMissions.length}/{SPACE_MISSIONS.length} Completed)
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {SPACE_MISSIONS.map((m) => {
              const done = completedSpaceMissions.includes(m.id);
              return (
                <div
                  key={m.id}
                  data-testid={`space-mission-${m.id}`}
                  className={`p-3 rounded-xl border flex flex-col justify-between gap-1.5 ${
                    done ? 'bg-emerald-950/40 border-emerald-500/50' : 'bg-[#0b1829] border-slate-800'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-bold text-stone-100">{m.title}</span>
                    {done ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    ) : (
                      <span className="text-[11px] font-bold text-amber-300 shrink-0">
                        +₹{m.reward.toLocaleString('en-IN')}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-300">{m.description}</p>
                  <div className="text-[10px] font-semibold text-cyan-300 uppercase">
                    {done ? 'Mission Accomplished' : `Objective: ${m.objectiveLabel}`}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
