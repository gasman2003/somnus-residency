import React, { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/database';
import { Card, SectionHeader, Badge, EmptyState } from '../components/ui';
import { computeProcedureCounts, computeAirwayCounts } from '../lib/calculations';
import { Syringe, Wind, Activity, ShieldCheck } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';

const PROCEDURE_TARGETS: Record<string, number> = {
  'Arterial Line': 25,
  'CVC - IJ': 0,
  'CVC - Subclavian': 0,
  'CVC - Femoral': 0,
  'Swan-Ganz': 0,
  'Spinal': 0,
  'Epidural - Labor': 0,
  'Epidural - Thoracic': 0,
  'CSE': 0,
  'PNB - Single': 0,
  'PNB - Catheter': 0,
  'TEE - Basic': 0,
  'TEE - Comprehensive': 0,
  'POCUS - Gastric/Cardiac/Lung': 0,
};

export function ProceduresPage() {
  const cases = useLiveQuery(() => db.cases.toArray(), [], []);

  const procCounts = useMemo(() => computeProcedureCounts(cases), [cases]);
  const airway = useMemo(() => computeAirwayCounts(cases), [cases]);

  const procedureRows = useMemo(() => {
    const rows = Array.from(procCounts.entries()).map(([name, v]) => ({
      name,
      ...v,
      successRate: v.total > 0 ? Math.round((v.success / v.total) * 100) : 0,
      target: PROCEDURE_TARGETS[name] || 0,
    }));
    // Also include key procedures with zero counts so the vault feels complete
    const mustShow = [
      'Arterial Line',
      'CVC - IJ',
      'CVC - Subclavian',
      'CVC - Femoral',
      'Spinal',
      'Epidural - Labor',
      'Epidural - Thoracic',
      'CSE',
      'PNB - Single',
      'PNB - Catheter',
      'Swan-Ganz',
      'TEE - Basic',
      'TEE - Comprehensive',
      'POCUS - Gastric/Cardiac/Lung',
    ];
    for (const name of mustShow) {
      if (!rows.find((r) => r.name === name)) {
        rows.push({ name, total: 0, success: 0, usGuided: 0, successRate: 0, target: PROCEDURE_TARGETS[name] || 0 });
      }
    }
    return rows.sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));
  }, [procCounts]);

  const totalProcedures = procedureRows.reduce((s, r) => s + r.total, 0);
  const totalSuccessful = procedureRows.reduce((s, r) => s + r.success, 0);
  const totalUS = procedureRows.reduce((s, r) => s + r.usGuided, 0);
  const overallSuccess = totalProcedures > 0 ? Math.round((totalSuccessful / totalProcedures) * 100) : 0;

  const airwayRows = useMemo(() => {
    return Array.from(airway.counts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);
  }, [airway]);

  const chartData = procedureRows.filter((r) => r.total > 0).slice(0, 10).map((r) => ({ name: r.name.replace(' - ', '\n'), count: r.total }));

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-clinical-cyan font-medium mb-1">Credentialing vault</p>
        <h1 className="page-title">Procedures & Airway</h1>
        <p className="text-sm text-[#7E8CA2] mt-1.5">
          Aggregated from your case logs. Use this for credentialing, privileging, and self-audit.
        </p>
      </div>

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        <div className="card p-4">
          <div className="flex items-center gap-2 text-[#8A96A8] mb-2">
            <Syringe size={16} className="text-clinical-cyan" />
            <span className="text-[11px] font-semibold uppercase tracking-wider">Total Procedures</span>
          </div>
          <div className="stat-value">{totalProcedures}</div>
          <div className="text-xs text-[#7E8CA2] mt-1">across all logged cases</div>
        </div>
        <div className="card p-4">
          <div className="flex items-center gap-2 text-[#8A96A8] mb-2">
            <ShieldCheck size={16} className="text-clinical-teal" />
            <span className="text-[11px] font-semibold uppercase tracking-wider">Success Rate</span>
          </div>
          <div className="stat-value text-clinical-teal">{overallSuccess}%</div>
          <div className="text-xs text-[#7E8CA2] mt-1">{totalSuccessful} successful</div>
        </div>
        <div className="card p-4">
          <div className="flex items-center gap-2 text-[#8A96A8] mb-2">
            <Activity size={16} className="text-clinical-blue" />
            <span className="text-[11px] font-semibold uppercase tracking-wider">US-Guided</span>
          </div>
          <div className="stat-value">{totalUS}</div>
          <div className="text-xs text-[#7E8CA2] mt-1">ultrasound-guided procedures</div>
        </div>
        <div className="card p-4">
          <div className="flex items-center gap-2 text-[#8A96A8] mb-2">
            <Wind size={16} className="text-clinical-amber" />
            <span className="text-[11px] font-semibold uppercase tracking-wider">Difficult Airways</span>
          </div>
          <div className="stat-value text-clinical-amber">{airway.difficult}</div>
          <div className="text-xs text-[#7E8CA2] mt-1">flagged cases</div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <Card className="xl:col-span-2">
          <SectionHeader
            title="Procedure log"
            subtitle="Counts are derived from procedures recorded in case logs."
          />
          {totalProcedures === 0 ? (
            <EmptyState
              icon={<Syringe size={22} />}
              title="No procedures logged yet"
              description="Add procedures inside case logs (arterial lines, CVCs, neuraxial, blocks, TEE, POCUS) and they will appear here automatically."
            />
          ) : (
            <div className="overflow-x-auto -mx-1">
              <table className="w-full min-w-[640px] text-sm">
                <thead>
                  <tr className="text-left text-[11px] uppercase tracking-wider text-[#7E8CA2] border-b border-[#243047]">
                    <th className="py-2.5 px-2 font-semibold">Procedure</th>
                    <th className="py-2.5 px-2 font-semibold text-right">Total</th>
                    <th className="py-2.5 px-2 font-semibold text-right">Successful</th>
                    <th className="py-2.5 px-2 font-semibold text-right">Success %</th>
                    <th className="py-2.5 px-2 font-semibold text-right">US-guided</th>
                    <th className="py-2.5 px-2 font-semibold text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1C2740]">
                  {procedureRows.map((r) => (
                    <tr key={r.name} className="hover:bg-obsidian-700/20">
                      <td className="py-3 px-2 text-[#E4E9F1] font-medium">{r.name}</td>
                      <td className="py-3 px-2 text-right font-mono text-[#D7DFEA]">{r.total}</td>
                      <td className="py-3 px-2 text-right font-mono text-[#A8B6CA]">{r.success}</td>
                      <td className="py-3 px-2 text-right font-mono">
                        <span className={r.total === 0 ? 'text-[#5E6C82]' : r.successRate >= 90 ? 'text-clinical-teal' : r.successRate >= 70 ? 'text-clinical-amber' : 'text-clinical-rose'}>
                          {r.total === 0 ? '—' : `${r.successRate}%`}
                        </span>
                      </td>
                      <td className="py-3 px-2 text-right font-mono text-[#A8B6CA]">{r.usGuided || '—'}</td>
                      <td className="py-3 px-2 text-right">
                        {r.target > 0 ? (
                          r.total >= r.target ? (
                            <Badge tone="teal">Met ({r.target})</Badge>
                          ) : (
                            <Badge tone={r.total >= r.target * 0.7 ? 'amber' : 'slate'}>
                              {r.total}/{r.target}
                            </Badge>
                          )
                        ) : (
                          <span className="text-[11px] text-[#5E6C82]">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card>
          <SectionHeader title="Airway devices" subtitle="Logged airway management across cases." />
          {airwayRows.length === 0 ? (
            <p className="text-sm text-[#6F7F96] py-8 text-center">No airway data yet.</p>
          ) : (
            <div className="space-y-3">
              {airwayRows.map((r) => {
                const max = airwayRows[0]?.count || 1;
                return (
                  <div key={r.name}>
                    <div className="flex items-center justify-between gap-3 text-sm mb-1">
                      <span className="text-[#D7DFEA] truncate">{r.name}</span>
                      <span className="font-mono text-[#A8B6CA]">{r.count}</span>
                    </div>
                    <div className="h-1.5 bg-[#1C2740] rounded-full overflow-hidden">
                      <div className="h-full bg-clinical-cyan/80 rounded-full" style={{ width: `${(r.count / max) * 100}%` }} />
                    </div>
                  </div>
                );
              })}
              <div className="pt-3 mt-3 border-t border-[#243047] flex items-center justify-between text-sm">
                <span className="text-[#D7DFEA]">Difficult airway flags</span>
                <Badge tone={airway.difficult > 0 ? 'amber' : 'slate'}>{airway.difficult}</Badge>
              </div>
            </div>
          )}
        </Card>
      </div>

      {chartData.length > 0 && (
        <Card>
          <SectionHeader title="Top procedures" subtitle="Most frequently logged procedures." />
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} layout="vertical" margin={{ top: 5, right: 20, left: 10, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E2A3D" horizontal={false} />
                <XAxis type="number" tick={{ fill: '#7E8CA2', fontSize: 11 }} axisLine={false} tickLine={false} allowDecimals={false} />
                <YAxis type="category" dataKey="name" tick={{ fill: '#A8B6CA', fontSize: 11 }} axisLine={false} tickLine={false} width={130} />
                <Tooltip
                  cursor={{ fill: 'rgba(45,212,212,0.06)' }}
                  contentStyle={{ backgroundColor: '#151C2B', border: '1px solid #2A3650', borderRadius: 10, color: '#E8EDF4' }}
                />
                <Bar dataKey="count" name="Count" fill="#2DD4D4" radius={[0, 6, 6, 0]} maxBarSize={28} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      )}
    </div>
  );
}
