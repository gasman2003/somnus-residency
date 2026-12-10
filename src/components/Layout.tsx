import React from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  ClipboardList,
  Syringe,
  GraduationCap,
  Settings,
  Timer,
  Play,
  Pause,
  Square,
  ShieldCheck,
  Plus,
} from 'lucide-react';
import { cn, formatDurationHMS } from '../lib/utils';
import { useActiveTimer, useElapsedMs, pauseTimer, resumeTimer, stopTimer, markTimerMilestone } from '../lib/timer';
import { db } from '../db/database';

const navItems = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/cases', label: 'Cases', icon: ClipboardList },
  { to: '/procedures', label: 'Procedures', icon: Syringe },
  { to: '/portfolio', label: 'Portfolio', icon: GraduationCap },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export function Layout() {
  const location = useLocation();
  const navigate = useNavigate();
  const timer = useActiveTimer();
  const elapsedMs = useElapsedMs(timer ?? null);

  const handleStop = async () => {
    const result = await stopTimer();
    // Navigate to case editor with timer data prefilled via state
    navigate('/cases/new', {
      state: {
        fromTimer: true,
        elapsedMs: result?.elapsedMs || 0,
        milestones: result?.milestones || {},
        caseDraftId: result?.caseDraftId,
      },
    });
  };

  const handleQuickMilestone = async (key: 'inductionTime' | 'surgeryStart' | 'surgeryEnd') => {
    await markTimerMilestone(key);
  };

  return (
    <div className="min-h-screen text-[#E8EDF4]">
      {/* Desktop sidebar */}
      <aside className="hidden lg:flex fixed left-0 top-0 bottom-0 w-[260px] bg-obsidian-900/85 backdrop-blur border-r border-[#1E2A3D] flex-col z-40">
        <div className="px-5 py-5 border-b border-[#1E2A3D]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-clinical-cyan/25 to-clinical-teal/20 border border-clinical-cyan/30 flex items-center justify-center shadow-[0_0_24px_rgba(45,212,212,0.12)]">
              <svg viewBox="0 0 24 24" className="w-5 h-5 text-clinical-cyan" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M4 12h3l2 5 4-10 2 5h5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
            <div>
              <div className="font-bold text-[#F3F6FA] tracking-tight leading-none">AetherLog</div>
              <div className="text-[11px] text-[#7E8CA2] mt-1">Residency Portfolio</div>
            </div>
          </div>
        </div>

        <nav className="p-3 flex-1">
          <div className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = item.to === '/' ? location.pathname === '/' : location.pathname.startsWith(item.to);
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={cn(
                    'flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all',
                    active
                      ? 'bg-clinical-cyan/10 text-clinical-cyan border border-clinical-cyan/20'
                      : 'text-[#9AA7BA] hover:bg-obsidian-700 hover:text-[#E8EDF4] border border-transparent'
                  )}
                >
                  <Icon size={18} />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </div>

          <div className="mt-6 px-1">
            <button
              onClick={() => navigate('/cases/new')}
              className="w-full btn-primary justify-center"
            >
              <Plus size={16} />
              Log New Case
            </button>
          </div>
        </nav>

        <div className="p-4 border-t border-[#1E2A3D]">
          <div className="flex items-start gap-2.5 text-[11px] text-[#7E8CA2]">
            <ShieldCheck size={14} className="text-clinical-teal mt-0.5 flex-shrink-0" />
            <p className="leading-relaxed">
              <span className="text-[#A8B6CA] font-medium">Local-only & de-identified.</span>{' '}
              Data stays on this device. No patient identifiers.
            </p>
          </div>
        </div>
      </aside>

      {/* Main column */}
      <div className="lg:pl-[260px] min-h-screen flex flex-col">
        {/* Mobile top bar */}
        <header className="lg:hidden sticky top-0 z-40 bg-obsidian-950/90 backdrop-blur-md border-b border-[#1E2A3D] safe-top">
          <div className="px-4 py-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-clinical-cyan/25 to-clinical-teal/20 border border-clinical-cyan/30 flex items-center justify-center">
                <svg viewBox="0 0 24 24" className="w-4 h-4 text-clinical-cyan" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <path d="M4 12h3l2 5 4-10 2 5h5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>
              <div>
                <div className="font-bold text-sm tracking-tight leading-none">AetherLog</div>
                <div className="text-[10px] text-[#7E8CA2] mt-0.5">Offline · De-identified</div>
              </div>
            </div>
            <button
              onClick={() => navigate('/cases/new')}
              className="btn-primary btn-sm"
              aria-label="Log new case"
            >
              <Plus size={14} />
              <span className="hidden sm:inline">New Case</span>
            </button>
          </div>
        </header>

        {/* Live timer banner */}
        {timer && (
          <div className="sticky top-[57px] lg:top-0 z-30 bg-[#0A1A1F]/95 backdrop-blur-md border-b border-clinical-cyan/25">
            <div className="px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2 mr-2">
                <span className="relative flex h-2.5 w-2.5">
                  <span className={cn('absolute inline-flex h-full w-full rounded-full bg-clinical-cyan opacity-75', timer.isRunning && 'animate-ping')} />
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-clinical-cyan" />
                </span>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-clinical-cyan">
                  Active Case
                </span>
              </div>

              <div className="font-mono text-lg sm:text-xl font-semibold text-[#ECF8F8] tabular-nums tracking-tight min-w-[96px]">
                {formatDurationHMS(elapsedMs)}
              </div>

              <div className="flex items-center gap-1.5 ml-auto sm:ml-0">
                {timer.isRunning ? (
                  <button onClick={() => pauseTimer()} className="btn-secondary btn-sm !px-2.5" title="Pause timer">
                    <Pause size={14} />
                    <span className="hidden sm:inline">Pause</span>
                  </button>
                ) : (
                  <button onClick={() => resumeTimer()} className="btn-secondary btn-sm !px-2.5" title="Resume timer">
                    <Play size={14} />
                    <span className="hidden sm:inline">Resume</span>
                  </button>
                )}
                <button onClick={handleStop} className="btn-sm !px-2.5 bg-clinical-amber/15 text-clinical-amber border border-clinical-amber/30 hover:bg-clinical-amber/25 rounded-lg font-semibold inline-flex items-center gap-1.5" title="End case and save">
                  <Square size={13} />
                  <span className="hidden sm:inline">End & Save</span>
                  <span className="sm:hidden">End</span>
                </button>
              </div>

              <div className="hidden md:flex items-center gap-1.5 ml-2">
                <span className="text-[10px] text-[#6F8299] uppercase tracking-wider mr-1">Mark:</span>
                <MilestoneChip
                  label="Induction"
                  value={timer.milestones.inductionTime}
                  onClick={() => handleQuickMilestone('inductionTime')}
                />
                <MilestoneChip
                  label="Surg Start"
                  value={timer.milestones.surgeryStart}
                  onClick={() => handleQuickMilestone('surgeryStart')}
                />
                <MilestoneChip
                  label="Surg End"
                  value={timer.milestones.surgeryEnd}
                  onClick={() => handleQuickMilestone('surgeryEnd')}
                />
              </div>
            </div>
          </div>
        )}

        {/* Page content */}
        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-5 sm:py-6 pb-24 lg:pb-8">
          <div className="max-w-7xl mx-auto">
            <Outlet />
          </div>
        </main>
      </div>

      {/* Mobile bottom nav */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-obsidian-950/95 backdrop-blur-md border-t border-[#1E2A3D] safe-bottom">
        <div className="grid grid-cols-5 gap-1 px-2 py-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = item.to === '/' ? location.pathname === '/' : location.pathname.startsWith(item.to);
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={cn(
                  'flex flex-col items-center gap-1 py-2 rounded-xl text-[10px] font-medium transition-colors',
                  active ? 'text-clinical-cyan' : 'text-[#7E8CA2]'
                )}
              >
                <Icon size={20} strokeWidth={active ? 2.2 : 1.8} />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

function MilestoneChip({
  label,
  value,
  onClick,
}: {
  label: string;
  value?: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'px-2 py-1 rounded-md text-[10px] font-semibold border transition-colors',
        value
          ? 'bg-clinical-teal/10 text-clinical-teal border-clinical-teal/25'
          : 'bg-obsidian-800 text-[#8A96A8] border-[#2A3650] hover:border-clinical-cyan/30 hover:text-[#C8D5E4]'
      )}
      title={value ? `${label}: ${value}` : `Mark ${label}`}
    >
      {value ? `${label} ${value}` : `+ ${label}`}
    </button>
  );
}
