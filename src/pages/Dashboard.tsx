import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Activity,
  Clock,
  Moon,
  TrendingUp,
  Plus,
  Timer,
  AlertTriangle,
  CheckCircle2,
  CalendarDays,
  BookOpen,
  GraduationCap,
  ChevronRight,
  Stethoscope,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { db } from '../db/database';
import { Card, CardTitle, StatTile, Badge, ProgressBar, SectionHeader } from '../components/ui';
import {
  computeAcgmeTargets,
  computeMonthlyVolume,
  computeSpecialtyMix,
  computeLeaveUsed,
  computeAfterHoursRatio,
  computeTotalAnesthesiaMinutes,
} from '../lib/calculations';
import { formatDate, formatMinutes, percent, cn, daysUntil } from '../lib/utils';
import { useActiveTimer, startTimer } from '../lib/timer';

const PIE_COLORS = ['#2DD4D4', '#5B9BFA', '#A78BFA', '#F5B84C', '#34D9A3', '#F06B72', '#94A3B8', '#38BDF8'];

export function DashboardPage() {
  const navigate = useNavigate();
  const cases = useLiveQuery(() => db.cases.toArray(), [], []);
  const leaves = useLiveQuery(() => db.leaves.toArray(), [], []);
  const cpd = useLiveQuery(() => db.cpd.toArray(), [], []);
  const academics = useLiveQuery(() => db.academics.toArray(), [], []);
  const settings = useLiveQuery(() => db.settings.get('settings'));
  const timer = useActiveTimer();

  const targets = useMemo(() => computeAcgmeTargets(cases, settings?.acgmeTargets), [cases, settings?.acgmeTargets]);
  const monthly = useMemo(() => computeMonthlyVolume(cases, 12), [cases]);
  const specialtyMix = useMemo(() => computeSpecialtyMix(cases).slice(0, 7), [cases]);
  const leaveUsed = useMemo(() => computeLeaveUsed(leaves), [leaves]);
  const afterHours = useMemo(() => computeAfterHoursRatio(cases), [cases]);
  const totalMinutes = useMemo(() => computeTotalAnesthesiaMinutes(cases), [cases]);
  const avgMinutes = cases.length ? Math.round(totalMinutes / cases.length) : 0;

  const metCount = targets.filter((t) => t.count >= t.target).length;
  const behindTargets = targets.filter((t) => t.count < t.target * 0.7);

  const attended = academics.filter((a) => a.direction === 'Attended').length;
  const delivered = academics.filter((a) => a.direction === 'Delivered').length;
  const totalCme = cpd.reduce((s, r) => s + (r.credits || 0), 0);

  const expiringSoon = cpd
    .map((r) => ({ ...r, days: daysUntil(r.expiryDate) }))
    .filter((r) => r.days !== null && r.days <= 90)
    .sort((a, b) => (a.days ?? 9999) - (b.days ?? 9999))
    .slice(0, 4);

  const recentCases = useMemo(() => {
    return [...cases].sort((a, b) => (b.date + b.createdAt).localeCompare(a.date + a.createdAt)).slice(0, 6);
  }, [cases]);

  const greetingName = settings?.residentName ? `, ${settings.residentName.split(' ')[0]}` : '';

  const handleStartTimer = async () => {
    await startTimer();
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <p className="text-sm text-clinical-cyan font-medium mb-1">Residency command center</p>
          <h1 className="page-title">Welcome back{greetingName}</h1>
          <p className="text-sm text-[#7E8CA2] mt-1.5">
            {new Date().toLocaleDateString(undefined, {
              weekday: 'long',
              month: 'long',
              day: 'numeric',
              year: 'numeric',
            })}{' '}
            · <span className="text-[#9AA7BA]">All data stored locally on this device</span>
          </p>
        </div>
        <div className="flex items-center gap-2">
          {!timer && (
            <button onClick={handleStartTimer} className="btn-secondary">
              <Timer size={16} className="text-clinical-cyan" />
              Start Live Timer
            </button>
          )}
          <button onClick={() => navigate('/cases/new')} className="btn-primary">
            <Plus size={16} />
            Log Case
          </button>
        </div>
      </div>

      {/* Stat tiles */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        <StatTile
          label="Total Cases"
          value={cases.length}
          sub={`${metCount}/${targets.length} ACGME targets met`}
          tone="cyan"
          icon={<Stethoscope size={18} />}
        />
        <StatTile
          label="Anesthesia Time"
          value={formatMinutes(totalMinutes)}
          sub={avgMinutes ? `Avg ${formatMinutes(avgMinutes)} / case` : 'Log case durations to track'}
          tone="teal"
          icon={<Clock size={18} />}
        />
        <StatTile
          label="After-Hours"
          value={`${Math.round(afterHours.ratio * 100)}%`}
          sub={`${afterHours.afterHours} night/weekend cases`}
          tone="amber"
          icon={<Moon size={18} />}
        />
        <StatTile
          label="CME / CPD Credits"
          value={totalCme}
          sub={`${cpd.length} CPD records · ${delivered} teaching delivered`}
          tone="violet"
          icon={<GraduationCap size={18} />}
        />
      </div>

      {/* Main grid: ACGME + side tiles */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        {/* ACGME progress */}
        <Card className="xl:col-span-2">
          <SectionHeader
            title="ACGME Minimums"
            subtitle="Case & procedure progress against common residency targets. Verify targets with your program."
            action={
              <Badge tone={metCount === targets.length ? 'teal' : 'amber'}>
                {metCount}/{targets.length} met
              </Badge>
            }
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3">
            {targets.map((t) => {
              const pct = t.target > 0 ? (t.count / t.target) * 100 : 0;
              const tone = pct >= 100 ? 'teal' : pct >= 70 ? 'amber' : 'rose';
              return (
                <div key={t.key} className="group">
                  <div className="flex items-baseline justify-between gap-3 mb-1.5">
                    <div className="min-w-0">
                      <span className="text-sm text-[#D7DFEA] truncate block">{t.shortLabel}</span>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <span className="font-mono text-xs text-[#A8B6CA]">
                        <span className={cn(pct >= 100 ? 'text-clinical-teal' : 'text-[#E8EDF4]')}>
                          {t.count}
                        </span>
                        <span className="text-[#5E6C82]"> / {t.target}</span>
                      </span>
                      {pct >= 100 && <CheckCircle2 size={14} className="text-clinical-teal" />}
                    </div>
                  </div>
                  <ProgressBar value={t.count} max={t.target} tone={tone} />
                </div>
              );
            })}
          </div>
          {behindTargets.length > 0 && cases.length > 0 && (
            <div className="mt-5 p-3 rounded-xl bg-clinical-amber/5 border border-clinical-amber/20 flex gap-2.5">
              <AlertTriangle size={16} className="text-clinical-amber mt-0.5 flex-shrink-0" />
              <p className="text-xs text-[#C9B88A]">
                <span className="font-semibold text-clinical-amber">Pacing note:</span>{' '}
                {behindTargets.slice(0, 3).map((t) => t.shortLabel).join(', ')}
                {behindTargets.length > 3 ? ` +${behindTargets.length - 3} more` : ''} are below 70% of
                target. Prioritize these rotations when scheduling.
              </p>
            </div>
          )}
        </Card>

        {/* Right column: ABA leave + Academic/CPD */}
        <div className="space-y-4">
          <Card>
            <SectionHeader
              title="ABA Absence Tracker"
              subtitle="Working days used against the 60-day CA-1 to CA-3 cap."
            />
            <div className="flex items-end justify-between gap-4 mb-3">
              <div>
                <div className="font-mono text-3xl font-semibold text-[#F3F6FA]">
                  {leaveUsed}
                  <span className="text-[#5E6C82] text-xl"> / 60</span>
                </div>
                <div className="text-xs text-[#7E8CA2] mt-1">working days used</div>
              </div>
              <div className={cn(
                'pill',
                leaveUsed >= 60 ? 'bg-clinical-rose/10 text-clinical-rose border border-clinical-rose/25' :
                leaveUsed >= 45 ? 'bg-clinical-amber/10 text-clinical-amber border border-clinical-amber/25' :
                'bg-clinical-teal/10 text-clinical-teal border border-clinical-teal/25'
              )}>
                {Math.max(0, 60 - leaveUsed)} days remaining
              </div>
            </div>
            <ProgressBar
              value={leaveUsed}
              max={60}
              tone={leaveUsed >= 55 ? 'rose' : leaveUsed >= 45 ? 'amber' : 'teal'}
            />
            <p className="text-[11px] text-[#6F7F96] mt-3 leading-relaxed">
              ABA allows up to 20 days/clinical year (60 total). Track actual working days here.
              Confirm program-specific rules with your PD.
            </p>
            <button
              onClick={() => navigate('/portfolio?tab=rotations')}
              className="mt-3 text-xs text-clinical-cyan hover:text-[#7BE8E8] font-medium inline-flex items-center gap-1"
            >
              Manage leaves & rotations <ChevronRight size={14} />
            </button>
          </Card>

          <Card>
            <SectionHeader
              title="Academic & CPD"
              subtitle="Teaching balance and credential currency."
            />
            <div className="grid grid-cols-2 gap-3 mb-4">
              <div className="bg-obsidian-900/70 border border-[#22304A] rounded-xl p-3">
                <div className="text-[10px] uppercase tracking-wider text-[#7E8CA2] font-semibold mb-1">Attended</div>
                <div className="font-mono text-xl font-semibold text-clinical-blue">{attended}</div>
              </div>
              <div className="bg-obsidian-900/70 border border-[#22304A] rounded-xl p-3">
                <div className="text-[10px] uppercase tracking-wider text-[#7E8CA2] font-semibold mb-1">Delivered</div>
                <div className="font-mono text-xl font-semibold text-clinical-teal">{delivered}</div>
              </div>
            </div>

            {/* Balance bar */}
            <div className="mb-4">
              <div className="flex justify-between text-[11px] text-[#7E8CA2] mb-1.5">
                <span>Attended vs. Delivered</span>
                <span className="font-mono">{attended + delivered > 0 ? `${Math.round((delivered / (attended + delivered)) * 100)}% delivered` : 'No data'}</span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-[#1C2740] overflow-hidden border border-[#25324A] flex">
                {attended + delivered > 0 ? (
                  <>
                    <div className="h-full bg-clinical-blue" style={{ width: `${(attended / (attended + delivered)) * 100}%` }} />
                    <div className="h-full bg-clinical-teal" style={{ width: `${(delivered / (attended + delivered)) * 100}%` }} />
                  </>
                ) : null}
              </div>
              <div className="flex gap-3 mt-2 text-[10px] text-[#7E8CA2]">
                <span className="inline-flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-clinical-blue" />Attended</span>
                <span className="inline-flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-clinical-teal" />Delivered</span>
              </div>
            </div>

            {expiringSoon.length > 0 ? (
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#8A96A8] mb-2">
                  Expiring soon
                </div>
                <div className="space-y-2">
                  {expiringSoon.map((r) => (
                    <div key={r.id} className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-[#C8D3E1] truncate">{r.title}</span>
                      <span className={cn(
                        'font-mono flex-shrink-0',
                        (r.days ?? 999) < 0 ? 'text-clinical-rose' : (r.days ?? 999) <= 30 ? 'text-clinical-amber' : 'text-[#8A96A8]'
                      )}>
                        {(r.days ?? 0) < 0 ? `Expired ${Math.abs(r.days ?? 0)}d ago` : `${r.days}d`}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <p className="text-xs text-[#6F7F96]">No certificates expiring in the next 90 days.</p>
            )}
          </Card>
        </div>
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <Card className="xl:col-span-2">
          <SectionHeader
            title="Monthly Case Volume"
            subtitle="Cases and anesthesia minutes over the last 12 months."
          />
          <div className="h-64 sm:h-72">
            {cases.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-[#6F7F96]">
                Log cases to see volume trends.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthly} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1E2A3D" vertical={false} />
                  <XAxis dataKey="label" tick={{ fill: '#7E8CA2', fontSize: 11 }} axisLine={{ stroke: '#243047' }} tickLine={false} />
                  <YAxis tick={{ fill: '#7E8CA2', fontSize: 11 }} axisLine={false} tickLine={false} allowDecimals={false} />
                  <Tooltip
                    cursor={{ fill: 'rgba(45,212,212,0.06)' }}
                    contentStyle={{ backgroundColor: '#151C2B', border: '1px solid #2A3650', borderRadius: 10, color: '#E8EDF4' }}
                    labelStyle={{ color: '#E8EDF4' }}
                  />
                  <Bar dataKey="count" name="Cases" fill="#2DD4D4" radius={[6, 6, 0, 0]} maxBarSize={42} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>

        <Card>
          <SectionHeader title="Specialty Mix" subtitle="Distribution by surgical specialty." />
          <div className="h-64 sm:h-72">
            {specialtyMix.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-[#6F7F96]">
                No cases logged yet.
              </div>
            ) : (
              <div className="h-full flex flex-col">
                <div className="flex-1 min-h-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={specialtyMix}
                        dataKey="value"
                        nameKey="name"
                        innerRadius="58%"
                        outerRadius="82%"
                        paddingAngle={3}
                        stroke="none"
                      >
                        {specialtyMix.map((_, i) => (
                          <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{ backgroundColor: '#151C2B', border: '1px solid #2A3650', borderRadius: 10, color: '#E8EDF4' }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 mt-2">
                  {specialtyMix.slice(0, 6).map((s, i) => (
                    <div key={s.name} className="flex items-center gap-2 text-[11px] text-[#A8B6CA] min-w-0">
                      <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: PIE_COLORS[i % PIE_COLORS.length] }} />
                      <span className="truncate">{s.name}</span>
                      <span className="ml-auto font-mono text-[#7E8CA2]">{s.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </Card>
      </div>

      {/* Recent cases */}
      <Card>
        <SectionHeader
          title="Recent Cases"
          subtitle="Your latest logged cases. Tap to review or edit."
          action={
            <button onClick={() => navigate('/cases')} className="btn-ghost btn-sm text-clinical-cyan">
              View all <ChevronRight size={14} />
            </button>
          }
        />
        {recentCases.length === 0 ? (
          <div className="py-10 text-center">
            <div className="inline-flex p-3 rounded-2xl bg-obsidian-900 border border-[#243047] text-[#6F7F96] mb-3">
              <ClipboardListIcon />
            </div>
            <p className="text-sm text-[#A8B6CA] font-medium">No cases logged yet</p>
            <p className="text-xs text-[#6F7F96] mt-1">Start with a live timer or log a case manually.</p>
            <button onClick={() => navigate('/cases/new')} className="btn-primary btn-sm mt-4">
              <Plus size={14} /> Log your first case
            </button>
          </div>
        ) : (
          <div className="divide-y divide-[#1E2A3D]">
            {recentCases.map((c) => (
              <button
                key={c.id}
                onClick={() => navigate(`/cases/${c.id}`)}
                className="w-full text-left py-3.5 flex items-center gap-4 hover:bg-obsidian-700/30 -mx-2 px-2 rounded-xl transition-colors"
              >
                <div className="w-10 h-10 rounded-xl bg-obsidian-900 border border-[#243047] flex items-center justify-center flex-shrink-0">
                  <span className="text-[10px] font-bold text-clinical-cyan font-mono">
                    {c.primaryTechnique}
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-medium text-[#E8EDF4] truncate">
                      {c.procedureName || 'Untitled case'}
                    </p>
                    {c.isEmergencyE && <Badge tone="rose">E</Badge>}
                    {c.urgency === 'Emergent' && <Badge tone="rose">Emergent</Badge>}
                  </div>
                  <p className="text-xs text-[#7E8CA2] mt-0.5 truncate">
                    {formatDate(c.date)} · {c.surgicalSpecialty} · ASA {c.asaStatus}
                    {c.timestamps.totalMinutes ? ` · ${formatMinutes(c.timestamps.totalMinutes)}` : ''}
                  </p>
                </div>
                <div className="hidden sm:flex items-center gap-2 flex-shrink-0">
                  {c.acgmeFlags.cardiacWithCPB && <Badge tone="violet">CPB</Badge>}
                  {c.acgmeFlags.cesareanSection && <Badge tone="blue">C/S</Badge>}
                  {c.acgmeFlags.pediatricUnder3m && <Badge tone="amber">&lt;3m</Badge>}
                </div>
                <ChevronRight size={16} className="text-[#5E6C82] flex-shrink-0" />
              </button>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

function ClipboardListIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="8" y="2" width="8" height="4" rx="1" />
      <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
      <path d="M9 12h6M9 16h4" />
    </svg>
  );
}
