import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Plus,
  Search,
  Filter,
  Trash2,
  Copy,
  ChevronRight,
  Clock,
  Calendar,
} from 'lucide-react';
import { db } from '../db/database';
import type { AnesthesiaCase } from '../db/schema';
import { Card, Badge, EmptyState, Modal } from '../components/ui';
import { formatDate, formatMinutes, cn, nowISO, uid } from '../lib/utils';

type QuickFilter = 'all' | 'GA' | 'Regional' | 'OB' | 'Peds' | 'Cardiac' | 'AfterHours';

export function CasesPage() {
  const navigate = useNavigate();
  const cases = useLiveQuery(() => db.cases.toArray(), [], []);
  const rotations = useLiveQuery(() => db.rotations.toArray(), [], []);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<QuickFilter>('all');
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const rotationById = useMemo(() => new Map(rotations.map((r) => [r.id, r])), [rotations]);

  const filtered = useMemo(() => {
    let list = [...cases].sort((a, b) => (b.date + (b.createdAt || '')).localeCompare(a.date + (a.createdAt || '')));
    if (query.trim()) {
      const q = query.toLowerCase();
      list = list.filter((c) => {
        const hay = [
          c.procedureName,
          c.surgicalSpecialty,
          c.hospitalSite,
          c.supervisingAttending,
          c.primaryTechnique,
          c.clinicalPearls,
          ...c.tags,
          ...c.complications,
          ...c.procedures.map((p) => p.type),
          ...c.procedures.map((p) => p.blockName || ''),
        ]
          .join(' ')
          .toLowerCase();
        return hay.includes(q);
      });
    }
    switch (filter) {
      case 'GA':
        list = list.filter((c) => c.primaryTechnique === 'GA');
        break;
      case 'Regional':
        list = list.filter((c) => ['Spinal', 'Epidural', 'CSE', 'PNB'].includes(c.primaryTechnique) || c.procedures.some((p) => p.type.includes('Epidural') || p.type.includes('Spinal') || p.type.includes('PNB') || p.type === 'CSE'));
        break;
      case 'OB':
        list = list.filter((c) => c.acgmeFlags.cesareanSection || c.acgmeFlags.vaginalDelivery || c.surgicalSpecialty === 'Obstetric');
        break;
      case 'Peds':
        list = list.filter((c) => c.acgmeFlags.pediatricTotal || c.ageCategory === '<3m' || c.ageCategory === '3m-<3y' || c.ageCategory === '3-<12y');
        break;
      case 'Cardiac':
        list = list.filter((c) => c.acgmeFlags.cardiacTotal || c.surgicalSpecialty === 'Cardiac');
        break;
      case 'AfterHours':
        list = list.filter((c) => c.timestamps.isAfterHours);
        break;
    }
    return list;
  }, [cases, query, filter]);

  const handleDelete = async () => {
    if (!deleteId) return;
    await db.cases.delete(deleteId);
    setDeleteId(null);
  };

  const handleDuplicate = async (c: AnesthesiaCase) => {
    const now = nowISO();
    const copy: AnesthesiaCase = {
      ...structuredClone(c),
      id: uid(),
      date: now.slice(0, 10),
      createdAt: now,
      updatedAt: now,
      clinicalPearls: '',
      complications: [],
      timestamps: {
        ...c.timestamps,
        anesthesiaStart: undefined,
        inductionTime: undefined,
        surgeryStart: undefined,
        surgeryEnd: undefined,
        anesthesiaEnd: undefined,
        totalMinutes: 0,
      },
    };
    await db.cases.put(copy);
    navigate(`/cases/${copy.id}`);
  };

  const filters: { value: QuickFilter; label: string }[] = [
    { value: 'all', label: 'All' },
    { value: 'GA', label: 'GA' },
    { value: 'Regional', label: 'Regional' },
    { value: 'OB', label: 'OB' },
    { value: 'Peds', label: 'Peds' },
    { value: 'Cardiac', label: 'Cardiac' },
    { value: 'AfterHours', label: 'After-hours' },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <p className="text-sm text-clinical-cyan font-medium mb-1">Case log</p>
          <h1 className="page-title">Cases</h1>
          <p className="text-sm text-[#7E8CA2] mt-1.5">
            {cases.length} case{cases.length === 1 ? '' : 's'} logged. Tap a case to edit or review.
          </p>
        </div>
        <button onClick={() => navigate('/cases/new')} className="btn-primary">
          <Plus size={16} />
          Log Case
        </button>
      </div>

      {/* Search + filters */}
      <Card className="p-3 sm:p-4">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6F7F96]" />
            <input
              className="input pl-9"
              placeholder="Search procedure, specialty, attending, tag, block..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <div className="flex items-center gap-2 overflow-x-auto pb-1 md:pb-0">
            <Filter size={14} className="text-[#6F7F96] flex-shrink-0 hidden md:block" />
            {filters.map((f) => (
              <button
                key={f.value}
                onClick={() => setFilter(f.value)}
                className={cn(
                  'px-3 py-2 rounded-lg text-xs font-semibold whitespace-nowrap border transition-colors',
                  filter === f.value
                    ? 'bg-clinical-cyan/10 text-clinical-cyan border-clinical-cyan/25'
                    : 'bg-obsidian-900 text-[#8A96A8] border-[#2A3650] hover:text-[#D6DEE9]'
                )}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
      </Card>

      {/* List */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={<Calendar size={22} />}
          title={cases.length === 0 ? 'No cases yet' : 'No matching cases'}
          description={
            cases.length === 0
              ? 'Log your first case to start building your ACGME-aligned portfolio. All data stays local and de-identified.'
              : 'Try a different search or filter.'
          }
          action={
            cases.length === 0 ? (
              <button onClick={() => navigate('/cases/new')} className="btn-primary">
                <Plus size={16} /> Log first case
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-2">
          {filtered.map((c) => (
            <div
              key={c.id}
              className="card-interactive p-4 flex items-start gap-4 group"
            >
              <button
                onClick={() => navigate(`/cases/${c.id}`)}
                className="flex items-start gap-4 flex-1 min-w-0 text-left"
              >
                <div className="w-12 h-12 rounded-xl bg-obsidian-900 border border-[#243047] flex flex-col items-center justify-center flex-shrink-0">
                  <span className="text-[10px] font-bold text-clinical-cyan font-mono leading-none">
                    {c.primaryTechnique}
                  </span>
                  <span className="text-[9px] text-[#6F7F96] mt-1 font-mono">
                    ASA {c.asaStatus}{c.isEmergencyE ? 'E' : ''}
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-sm font-semibold text-[#EDF2F8] truncate">
                      {c.procedureName || 'Untitled case'}
                    </h3>
                    {c.urgency === 'Emergent' && <Badge tone="rose">Emergent</Badge>}
                    {c.urgency === 'Urgent' && <Badge tone="amber">Urgent</Badge>}
                    {c.airway.difficultAirwayFlag && <Badge tone="rose">Difficult airway</Badge>}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1.5 text-xs text-[#7E8CA2]">
                    <span className="inline-flex items-center gap-1">
                      <Calendar size={12} />
                      {formatDate(c.date)}
                    </span>
                    <span>{c.surgicalSpecialty}</span>
                    {c.hospitalSite && <span className="text-[#6A7A90]">{c.hospitalSite}</span>}
                    {c.timestamps.totalMinutes > 0 && (
                      <span className="inline-flex items-center gap-1">
                        <Clock size={12} />
                        {formatMinutes(c.timestamps.totalMinutes)}
                      </span>
                    )}
                    <span className="text-[#6A7A90]">{c.ageCategory}</span>
                    {c.rotationId && rotationById.get(c.rotationId) && (
                      <span className="text-clinical-blue/90">
                        {rotationById.get(c.rotationId)!.serviceName}
                      </span>
                    )}
                  </div>
                  {(c.procedures.length > 0 || c.acgmeFlags.cardiacWithCPB || c.acgmeFlags.cesareanSection || c.acgmeFlags.pediatricUnder3m) && (
                    <div className="flex flex-wrap gap-1.5 mt-2.5">
                      {c.procedures.slice(0, 3).map((p, i) => (
                        <Badge key={i} tone="cyan" className="!text-[10px]">
                          {p.blockName ? `${p.type}: ${p.blockName}` : p.type}
                        </Badge>
                      ))}
                      {c.procedures.length > 3 && (
                        <Badge tone="slate" className="!text-[10px]">+{c.procedures.length - 3} more</Badge>
                      )}
                      {c.acgmeFlags.cardiacWithCPB && <Badge tone="violet" className="!text-[10px]">CPB</Badge>}
                      {c.acgmeFlags.cesareanSection && <Badge tone="blue" className="!text-[10px]">C-section</Badge>}
                    </div>
                  )}
                </div>
              </button>

              <div className="flex items-center gap-1 flex-shrink-0 self-center">
                <button
                  onClick={() => handleDuplicate(c)}
                  className="btn-ghost !p-2 text-[#6F7F96] hover:text-clinical-cyan"
                  title="Duplicate as template"
                >
                  <Copy size={16} />
                </button>
                <button
                  onClick={() => setDeleteId(c.id)}
                  className="btn-ghost !p-2 text-[#6F7F96] hover:text-clinical-rose"
                  title="Delete case"
                >
                  <Trash2 size={16} />
                </button>
                <button
                  onClick={() => navigate(`/cases/${c.id}`)}
                  className="btn-ghost !p-2 text-[#6F7F96]"
                  aria-label="Open case"
                >
                  <ChevronRight size={18} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={!!deleteId}
        onClose={() => setDeleteId(null)}
        title="Delete case"
      >
        <p className="text-sm text-[#A8B6CA]">
          This will permanently remove the case from this device's local log. This cannot be undone.
        </p>
        <div className="flex justify-end gap-2 mt-6">
          <button onClick={() => setDeleteId(null)} className="btn-secondary">Cancel</button>
          <button onClick={handleDelete} className="btn-danger">Delete case</button>
        </div>
      </Modal>
    </div>
  );
}
