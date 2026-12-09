import React from 'react';
import { AlertTriangle, Building2, Car, Hammer, Zap } from 'lucide-react';
import { DestructionStats } from '../game/types';

interface NarmadaStatsModalProps {
  stats: DestructionStats;
  onStartRebuildMission: () => void;
  onInstantRebuild: () => void;
  onContinue: () => void;
}

export const NarmadaStatsModal: React.FC<NarmadaStatsModalProps> = ({
  stats,
  onStartRebuildMission,
  onInstantRebuild,
  onContinue,
}) => {
  return (
    <div
      data-testid="narmada-stats-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
    >
      <div className="w-full max-w-lg rounded-2xl border-2 border-cyan-400/75 bg-[#0c141d] text-stone-100 shadow-2xl p-5">
        <div className="flex items-center gap-3 pb-3 border-b border-cyan-900/60">
          <div className="w-11 h-11 rounded-xl bg-cyan-500/20 border border-cyan-400/70 flex items-center justify-center text-cyan-300 shrink-0">
            <Zap className="w-6 h-6" />
          </div>
          <div>
            <div className="text-[11px] font-bold uppercase tracking-widest text-cyan-300">
              FICTIONAL SUPERWEAPON AFTERMATH
            </div>
            <h2 className="text-xl font-black text-white">NARMADA PULSE DETONATED</h2>
          </div>
        </div>

        <p className="mt-3 text-xs text-stone-300 leading-relaxed">
          The golden-cyan pulse shockwave swept across Indrapur! Power grids are in temporary blackout and
          maximum 6-star emergency response has been dispatched.
        </p>

        <div className="mt-4 grid grid-cols-3 gap-2.5">
          <div className="p-3 rounded-xl bg-stone-900/90 border border-stone-700 text-center">
            <Building2 className="w-5 h-5 mx-auto text-amber-400 mb-1" />
            <div className="text-xl font-black text-amber-300">{stats.buildingsCollapsed}</div>
            <div className="text-[10px] uppercase tracking-wider text-stone-400">Collapsed</div>
          </div>
          <div className="p-3 rounded-xl bg-stone-900/90 border border-stone-700 text-center">
            <Car className="w-5 h-5 mx-auto text-rose-400 mb-1" />
            <div className="text-xl font-black text-rose-300">{stats.vehiclesWrecked}</div>
            <div className="text-[10px] uppercase tracking-wider text-stone-400">Wrecked</div>
          </div>
          <div className="p-3 rounded-xl bg-stone-900/90 border border-stone-700 text-center">
            <AlertTriangle className="w-5 h-5 mx-auto text-cyan-300 mb-1" />
            <div className="text-xl font-black text-cyan-200">{stats.cityDamagePercent}%</div>
            <div className="text-[10px] uppercase tracking-wider text-stone-400">City Damage</div>
          </div>
        </div>

        <div className="mt-4 flex flex-col gap-2">
          <button
            type="button"
            data-testid="start-rebuild-mission-btn"
            onClick={onStartRebuildMission}
            className="w-full py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-black text-sm flex items-center justify-center gap-2 transition-colors"
          >
            <Hammer className="w-4 h-4" />
            START "REBUILD INDRAPUR" MISSION (+₹6,000)
          </button>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onInstantRebuild}
              className="py-2 px-3 rounded-xl bg-emerald-600/90 hover:bg-emerald-500 text-white font-bold text-xs transition-colors"
            >
              Emergency Restore Now
            </button>
            <button
              type="button"
              onClick={onContinue}
              className="py-2 px-3 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-100 font-bold text-xs transition-colors"
            >
              Explore Aftermath
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
