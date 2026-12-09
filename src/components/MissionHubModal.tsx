import React, { useMemo, useState } from 'react';
import {
  ActiveMissionState,
  CompletedMissionRecord,
  MissionCategory,
  MissionDifficulty,
} from '../game/types';
import {
  isMissionUnlocked,
  MISSION_CATALOG_200,
  MISSION_CATEGORY_META,
} from '../game/missions200';
import {
  isSecretExpansionMissionUnlocked,
  SECRET_EXPANSION_MISSIONS,
} from '../game/megaWorld';

const EXPANSION_CATEGORY_META: { id: MissionCategory; label: string; shortLabel: string; accent: string }[] = [
  ...MISSION_CATEGORY_META,
  { id: 'alien_mystery', label: 'Alien Research Campaign (7)', shortLabel: 'Alien Mystery', accent: '#06b6d4' },
  { id: 'moon_conspiracy_fiction', label: 'Project Chandra (Fictional)', shortLabel: 'Moon Mystery', accent: '#f59e0b' },
  { id: 'secret_ops', label: 'Classified Secret Ops', shortLabel: 'Secret Ops', accent: '#dc2626' },
];

const ALL_MISSIONS = [...MISSION_CATALOG_200, ...SECRET_EXPANSION_MISSIONS];

interface MissionHubModalProps {
  activeMission: ActiveMissionState | null;
  activeMissionDistMeters?: number;
  completedMissionIds: string[];
  missionHistory: CompletedMissionRecord[];
  clearanceLevel?: number;
  onStartMission: (missionId: string) => void;
  onCancelMission: () => void;
  onClose: () => void;
}

type StatusFilter = 'all' | 'available' | 'completed' | 'locked';

const DIFFICULTY_STYLES: Record<MissionDifficulty, string> = {
  Easy: 'bg-[#14332b] text-[#6ee7b7] border-[#34d399]/40',
  Medium: 'bg-[#1e293b] text-[#93c5fd] border-[#60a5fa]/40',
  Hard: 'bg-[#3b2214] text-[#fcd34d] border-[#f59e0b]/40',
  Expert: 'bg-[#451a1a] text-[#fca5a5] border-[#f87171]/40',
  Master: 'bg-[#3b1548] text-[#e9d5ff] border-[#c084fc]/50',
};

function formatDist(meters?: number): string {
  if (meters === undefined || !Number.isFinite(meters)) return '';
  if (meters >= 1000) return `${(meters / 1000).toFixed(1)} km`;
  return `${Math.max(0, Math.round(meters))} m`;
}

export const MissionHubModal: React.FC<MissionHubModalProps> = ({
  activeMission,
  activeMissionDistMeters,
  completedMissionIds,
  missionHistory,
  clearanceLevel = 1,
  onStartMission,
  onCancelMission,
  onClose,
}) => {
  const [selectedTab, setSelectedTab] = useState<'all' | 'history' | MissionCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [difficultyFilter, setDifficultyFilter] = useState<'all' | MissionDifficulty>('all');

  const completedSet = useMemo(() => new Set(completedMissionIds), [completedMissionIds]);

  const titleById = useMemo(() => {
    const map = new Map<string, string>();
    for (const m of ALL_MISSIONS) map.set(m.id, m.title);
    return map;
  }, []);

  const categoryProgress = useMemo(() => {
    const counts: Record<MissionCategory, { done: number; total: number }> = {
      main_story: { done: 0, total: 0 },
      police_investigation: { done: 0, total: 0 },
      business_empire: { done: 0, total: 0 },
      politics_elections: { done: 0, total: 0 },
      racing_driving: { done: 0, total: 0 },
      mountain_exploration: { done: 0, total: 0 },
      ocean_island: { done: 0, total: 0 },
      rescue_emergency: { done: 0, total: 0 },
      social_development: { done: 0, total: 0 },
      space_exploration: { done: 0, total: 0 },
      alien_mystery: { done: 0, total: 0 },
      moon_conspiracy_fiction: { done: 0, total: 0 },
      secret_ops: { done: 0, total: 0 },
    };
    for (const m of ALL_MISSIONS) {
      const cat = m.category || 'main_story';
      if (counts[cat]) {
        counts[cat].total += 1;
        if (completedSet.has(m.id)) counts[cat].done += 1;
      }
    }
    return counts;
  }, [completedSet]);

  const checkUnlocked = (m: (typeof ALL_MISSIONS)[number]): boolean =>
    m.category === 'alien_mystery' || m.category === 'moon_conspiracy_fiction' || m.category === 'secret_ops'
      ? isSecretExpansionMissionUnlocked(m, completedMissionIds, clearanceLevel).unlocked
      : isMissionUnlocked(m, completedMissionIds);

  const filteredMissions = useMemo(() => {
    if (selectedTab === 'history') return [];
    const q = searchQuery.trim().toLowerCase();
    return ALL_MISSIONS.filter((m) => {
      const cat = m.category || 'main_story';
      const diff = m.difficulty || 'Medium';
      if (selectedTab !== 'all' && cat !== selectedTab) return false;
      if (difficultyFilter !== 'all' && diff !== difficultyFilter) return false;
      const done = completedSet.has(m.id);
      const unlocked = checkUnlocked(m);
      if (statusFilter === 'completed' && !done) return false;
      if (statusFilter === 'available' && (done || !unlocked)) return false;
      if (statusFilter === 'locked' && unlocked) return false;
      if (q) {
        const hay = `${m.title} ${m.description} ${m.giver} ${m.locationName || ''} ${m.chapterTitle || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [selectedTab, searchQuery, statusFilter, difficultyFilter, completedSet, completedMissionIds, clearanceLevel]);

  const activeDef = useMemo(
    () => (activeMission ? ALL_MISSIONS.find((m) => m.id === activeMission.missionId) || null : null),
    [activeMission]
  );

  const totalCompleted = completedSet.size;
  const totalCount = ALL_MISSIONS.length;
  const pct = Math.round((totalCompleted / Math.max(1, totalCount)) * 100);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-5 bg-[#090605]/85"
      data-testid="mission-hub-modal"
    >
      <div
        role="dialog"
        aria-label="Mission Command Center"
        className="w-full max-w-[1060px] h-[min(88vh,780px)] rounded-2xl bg-[#15100c] border-2 border-[#d4a373]/60 shadow-2xl flex flex-col overflow-hidden text-[#fff6ea]"
      >
        {/* Top Header */}
        <div className="px-4 py-3 bg-[#1f1712] border-b border-[#e8b86d]/30 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#b91c1c] border border-[#fca5a5]/40 flex items-center justify-center font-display font-black text-base text-white shrink-0">
              {totalCount}
            </div>
            <div className="min-w-0">
              <h2 className="font-display font-bold text-base sm:text-lg tracking-wider uppercase text-[#fbbf24] truncate">
                Indrapur Mission Command Center
              </h2>
              <div className="flex items-center gap-2 text-xs text-[#d6b68d]">
                <span data-testid="mission-hub-progress" className="tabular-nums font-semibold">
                  {totalCompleted} / {totalCount} Completed ({pct}%)
                </span>
                <span className="hidden sm:inline text-[#9c8266]">·</span>
                <span className="hidden sm:inline text-[#cbb092]">10 Connected Campaigns · Press [J]</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden md:block w-36 h-2 rounded-full bg-[#2a1f18] overflow-hidden border border-[#e8b86d]/25">
              <div className="h-full bg-[#f59e0b]" style={{ width: `${pct}%` }} />
            </div>
            <button
              type="button"
              data-testid="mission-hub-close"
              aria-label="Close Mission Command Center"
              onClick={onClose}
              className="px-3 py-1.5 rounded-lg bg-[#2e221a] hover:bg-[#443125] border border-[#e8b86d]/30 text-xs font-bold text-[#fff6ea] cursor-pointer"
            >
              Close ✕
            </button>
          </div>
        </div>

        {/* Active Mission Spotlight Banner */}
        {activeMission && (
          <div
            className="px-4 py-3 bg-[#2c1212] border-b border-[#f87171]/45 flex flex-col gap-2"
            data-testid="mission-hub-active-banner"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-2 py-0.5 rounded bg-[#dc2626] text-white text-[10px] font-black uppercase tracking-wider">
                  Active Mission
                </span>
                <span className="font-display font-bold text-sm sm:text-base text-[#fff6ea]">
                  {activeMission.title}
                </span>
                {activeDef?.chapterTitle && (
                  <span className="text-[11px] text-[#fcd34d] font-medium">
                    · {activeDef.chapterTitle}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                {activeMissionDistMeters !== undefined && (
                  <span className="px-2 py-0.5 rounded bg-[#1f1712] border border-[#fbbf24]/45 text-xs font-bold text-[#fbbf24] tabular-nums">
                    {formatDist(activeMissionDistMeters)} away
                  </span>
                )}
                {activeMission.timeRemainingSec !== null && (
                  <span className="px-2 py-0.5 rounded bg-[#7f1d1d] text-white text-xs font-bold tabular-nums">
                    {Math.ceil(activeMission.timeRemainingSec)}s left
                  </span>
                )}
                <button
                  type="button"
                  onClick={onCancelMission}
                  className="px-2.5 py-1 rounded-lg bg-[#451a1a] hover:bg-[#7f1d1d] text-[#fecaca] text-xs font-bold cursor-pointer"
                >
                  Abandon
                </button>
              </div>
            </div>

            {activeDef && <p className="text-xs text-[#f5d0c5]">{activeDef.description}</p>}

            <div className="flex flex-wrap items-center gap-2">
              {(activeDef?.checkpoints || []).map((cp, idx) => {
                const isDone = idx < activeMission.checkpointIdx;
                const isCurrent = idx === activeMission.checkpointIdx;
                return (
                  <div
                    key={`${cp.label}-${idx}`}
                    className={`px-2 py-1 rounded-lg text-[11px] border flex items-center gap-1.5 ${
                      isDone
                        ? 'bg-[#14332b] border-[#34d399]/50 text-[#6ee7b7] line-through'
                        : isCurrent
                          ? 'bg-[#3b2214] border-[#fbbf24] text-[#fef3c7] font-bold'
                          : 'bg-[#1f1712] border-[#e8b86d]/20 text-[#cbb092]'
                    }`}
                  >
                    <span>{isDone ? '✓' : isCurrent ? '▶' : `${idx + 1}.`}</span>
                    <span>{cp.label}</span>
                  </div>
                );
              })}
              <span className="ml-auto text-xs font-bold text-[#fbbf24] tabular-nums">
                Reward: ₹{activeMission.reward.toLocaleString('en-IN')}
                {activeDef?.reputationReward ? ` · +${activeDef.reputationReward} Rep` : ''}
              </span>
            </div>
          </div>
        )}

        {/* Category Navigation Tabs */}
        <div className="px-3 py-2 bg-[#1a130e] border-b border-[#e8b86d]/20 flex items-center gap-1.5 overflow-x-auto sm:flex-wrap">
          <button
            type="button"
            data-testid="mission-cat-all"
            onClick={() => setSelectedTab('all')}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-bold shrink-0 cursor-pointer border ${
              selectedTab === 'all'
                ? 'bg-[#d97706] text-[#140d08] border-[#fbbf24]'
                : 'bg-[#241a13] text-[#e8d5bd] border-[#e8b86d]/20 hover:bg-[#2f2219]'
            }`}
          >
            All ({totalCount})
          </button>

          {EXPANSION_CATEGORY_META.map((cat) => {
            const p = categoryProgress[cat.id];
            const active = selectedTab === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                data-testid={`mission-cat-${cat.id}`}
                onClick={() => setSelectedTab(cat.id)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold shrink-0 cursor-pointer border flex items-center gap-1.5 ${
                  active
                    ? 'bg-[#2f2219] text-white border-[#fbbf24]'
                    : 'bg-[#221913] text-[#d6b68d] border-[#e8b86d]/20 hover:bg-[#2a1f18]'
                }`}
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: cat.accent }}
                />
                <span>{cat.shortLabel}</span>
                <span className="text-[10px] opacity-80 tabular-nums">
                  {p.done}/{p.total}
                </span>
              </button>
            );
          })}

          <button
            type="button"
            data-testid="mission-cat-history"
            onClick={() => setSelectedTab('history')}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold shrink-0 cursor-pointer border ${
              selectedTab === 'history'
                ? 'bg-[#0f766e] text-white border-[#2dd4bf]'
                : 'bg-[#221913] text-[#99f6e4] border-[#2dd4bf]/25 hover:bg-[#19302c]'
            }`}
          >
            History ({missionHistory.length})
          </button>
        </div>

        {/* Search & Filters (hidden on History tab) */}
        {selectedTab !== 'history' && (
          <div className="px-4 py-2.5 bg-[#19120e] border-b border-[#e8b86d]/20 flex flex-wrap items-center gap-2">
            <input
              type="text"
              data-testid="mission-search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search missions, districts, characters..."
              aria-label="Search missions"
              className="flex-1 min-w-[180px] px-3 py-1.5 rounded-lg bg-[#241a13] border border-[#e8b86d]/30 text-xs text-white placeholder-[#9c8266]"
            />

            <div className="flex items-center gap-1">
              {(['all', 'available', 'completed', 'locked'] as StatusFilter[]).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold capitalize cursor-pointer ${
                    statusFilter === st
                      ? 'bg-[#d97706] text-[#140d08]'
                      : 'bg-[#241a13] text-[#d6b68d]'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>

            <select
              aria-label="Filter by difficulty"
              value={difficultyFilter}
              onChange={(e) => setDifficultyFilter(e.target.value as 'all' | MissionDifficulty)}
              className="px-2.5 py-1 rounded-lg bg-[#241a13] border border-[#e8b86d]/30 text-xs text-[#f5e6d3] cursor-pointer"
            >
              <option value="all">All Difficulties</option>
              <option value="Easy">Easy</option>
              <option value="Medium">Medium</option>
              <option value="Hard">Hard</option>
              <option value="Expert">Expert</option>
              <option value="Master">Master</option>
            </select>

            <span
              className="text-[11px] text-[#cbb092] tabular-nums ml-auto"
              data-testid="mission-filtered-count"
            >
              Showing {filteredMissions.length} of {totalCount}
            </span>
          </div>
        )}

        {/* Main Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-4">
          {selectedTab === 'history' ? (
            missionHistory.length === 0 ? (
              <div className="py-16 text-center text-sm text-[#cbb092]">
                No missions completed yet. Pick any unlocked mission from the 10 campaigns to start building your legacy!
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                {missionHistory.map((rec, i) => {
                  const meta = EXPANSION_CATEGORY_META.find((c) => c.id === rec.category);
                  return (
                    <div
                      key={`${rec.missionId}-${i}`}
                      className="p-3 rounded-xl bg-[#221913] border border-[#e8b86d]/25 flex flex-wrap items-center justify-between gap-2"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="px-1.5 py-0.5 rounded bg-[#14532d] text-[#86efac] text-[10px] font-bold">
                            COMPLETED
                          </span>
                          <span className="text-xs font-bold text-[#fff6ea]">{rec.title}</span>
                        </div>
                        <div className="text-[11px] text-[#cbb092] mt-0.5">
                          {meta?.label || rec.category} · Day {rec.completedDay} · {rec.completedTimeStr}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-[#fbbf24] tabular-nums">
                          +₹{rec.reward.toLocaleString('en-IN')}
                        </span>
                        <button
                          type="button"
                          onClick={() => onStartMission(rec.missionId)}
                          className="px-2.5 py-1 rounded-lg bg-[#33251c] hover:bg-[#473326] text-[#fde68a] text-[11px] font-bold cursor-pointer"
                        >
                          Replay
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          ) : filteredMissions.length === 0 ? (
            <div className="py-16 text-center text-sm text-[#cbb092]">
              No missions match your current filters. Clear search or switch status filter to view available missions.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filteredMissions.map((m, idx) => {
                const done = completedSet.has(m.id);
                const unlocked = checkUnlocked(m);
                const isActive = activeMission?.missionId === m.id;
                const cat = m.category || 'main_story';
                const diff: MissionDifficulty = m.difficulty || 'Medium';
                const catMeta = EXPANSION_CATEGORY_META.find((c) => c.id === cat);
                const prereqTitle = m.unlockAfterId ? titleById.get(m.unlockAfterId) : null;
                const displayNum = m.number ?? idx + 1;

                return (
                  <div
                    key={m.id}
                    data-testid="mission-card"
                    data-mission-id={m.id}
                    className={`p-3 rounded-xl border flex flex-col justify-between gap-2 ${
                      isActive
                        ? 'bg-[#311616] border-[#f87171]'
                        : done
                          ? 'bg-[#162620] border-[#34d399]/35'
                          : unlocked
                            ? 'bg-[#221913] border-[#e8b86d]/25'
                            : 'bg-[#1a1410] border-[#6b5a4b]/25 opacity-80'
                    }`}
                  >
                    <div className="flex flex-col gap-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-[10px] font-mono font-bold text-[#cbb092]">
                            #{String(displayNum).padStart(3, '0')}
                          </span>
                          <span
                            className="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase text-white"
                            style={{ backgroundColor: catMeta?.accent || '#475569' }}
                          >
                            {catMeta?.shortLabel || cat}
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[9px] font-bold border ${DIFFICULTY_STYLES[diff]}`}
                          >
                            {diff}
                          </span>
                          {done && (
                            <span className="px-1.5 py-0.5 rounded bg-[#14532d] text-[#86efac] text-[9px] font-bold">
                              ✓ DONE
                            </span>
                          )}
                        </div>
                        <div className="text-right shrink-0">
                          <div className="text-xs font-bold text-[#fbbf24] tabular-nums">
                            ₹{m.reward.toLocaleString('en-IN')}
                          </div>
                          {m.reputationReward ? (
                            <div className="text-[10px] text-[#86efac] tabular-nums">
                              +{m.reputationReward} Rep
                            </div>
                          ) : null}
                        </div>
                      </div>

                      <div>
                        <div className="text-sm font-bold text-[#fff6ea] leading-snug">{m.title}</div>
                        <div className="text-[11px] text-[#cbb092]">
                          {m.chapterTitle ? `${m.chapterTitle} · ` : ''}
                          {m.giver}
                          {m.locationName ? ` · ${m.locationName}` : ''}
                        </div>
                      </div>

                      <p className="text-xs text-[#e3cba9] leading-relaxed">{m.description}</p>

                      <div className="flex flex-wrap gap-1 text-[10px]">
                        <span className="px-1.5 py-0.5 rounded bg-[#2d2119] text-[#f5e6d3]">
                          {m.checkpoints.length} Objectives
                        </span>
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
                            Vehicle Ready
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="pt-1 flex items-center justify-between gap-2 border-t border-[#e8b86d]/15">
                      <span className="text-[10px] text-[#b89b7a] truncate">
                        1st Target: {m.checkpoints[0]?.label}
                      </span>
                      {isActive ? (
                        <span className="px-3 py-1.5 rounded-lg bg-[#dc2626] text-white text-[11px] font-bold shrink-0">
                          In Progress
                        </span>
                      ) : unlocked ? (
                        <button
                          type="button"
                          data-testid={`start-mission-${m.id}`}
                          onClick={() => onStartMission(m.id)}
                          className={`px-3 py-1.5 rounded-lg text-[11px] font-bold uppercase tracking-wide shrink-0 cursor-pointer ${
                            done
                              ? 'bg-[#0f766e] hover:bg-[#14b8a6] text-white'
                              : 'bg-[#b91c1c] hover:bg-[#dc2626] text-white'
                          }`}
                        >
                          {done ? 'Replay' : 'Start Mission'}
                        </button>
                      ) : (
                        <span className="px-2.5 py-1.5 rounded-lg bg-[#29201a] text-[#9c8266] text-[10px] font-semibold truncate max-w-[190px]">
                          Locked · Finish {prereqTitle || 'prior'}
                        </span>
                      )}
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
