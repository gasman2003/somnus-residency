import React from 'react';
import { cn } from '../lib/utils';
import { X } from 'lucide-react';

export function Card({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn('card p-4 sm:p-5', className)} {...props}>
      {children}
    </div>
  );
}

export function CardTitle({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return <h3 className={cn('section-title', className)}>{children}</h3>;
}

export function StatTile({
  label,
  value,
  sub,
  tone = 'cyan',
  icon,
}: {
  label: string;
  value: React.ReactNode;
  sub?: string;
  tone?: 'cyan' | 'teal' | 'amber' | 'rose' | 'violet' | 'blue';
  icon?: React.ReactNode;
}) {
  const toneMap: Record<string, string> = {
    cyan: 'text-clinical-cyan bg-clinical-cyan/10 border-clinical-cyan/20',
    teal: 'text-clinical-teal bg-clinical-teal/10 border-clinical-teal/20',
    amber: 'text-clinical-amber bg-clinical-amber/10 border-clinical-amber/20',
    rose: 'text-clinical-rose bg-clinical-rose/10 border-clinical-rose/20',
    violet: 'text-clinical-violet bg-clinical-violet/10 border-clinical-violet/20',
    blue: 'text-clinical-blue bg-clinical-blue/10 border-clinical-blue/20',
  };
  return (
    <div className="card p-4 flex items-start gap-3">
      {icon && (
        <div className={cn('mt-0.5 p-2 rounded-xl border', toneMap[tone])}>
          {icon}
        </div>
      )}
      <div className="min-w-0">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-[#8A96A8] mb-1">
          {label}
        </div>
        <div className="stat-value leading-none">{value}</div>
        {sub && <div className="text-xs text-[#7E8CA2] mt-1.5">{sub}</div>}
      </div>
    </div>
  );
}

export function Badge({
  children,
  tone = 'slate',
  className,
}: {
  children: React.ReactNode;
  tone?: 'slate' | 'cyan' | 'teal' | 'amber' | 'rose' | 'violet' | 'blue';
  className?: string;
}) {
  const tones: Record<string, string> = {
    slate: 'bg-[#243047] text-[#C5D0DF] border border-[#34445F]',
    cyan: 'bg-clinical-cyan/10 text-clinical-cyan border border-clinical-cyan/25',
    teal: 'bg-clinical-teal/10 text-clinical-teal border border-clinical-teal/25',
    amber: 'bg-clinical-amber/10 text-clinical-amber border border-clinical-amber/25',
    rose: 'bg-clinical-rose/10 text-clinical-rose border border-clinical-rose/25',
    violet: 'bg-clinical-violet/10 text-clinical-violet border border-clinical-violet/25',
    blue: 'bg-clinical-blue/10 text-clinical-blue border border-clinical-blue/25',
  };
  return <span className={cn('pill', tones[tone], className)}>{children}</span>;
}

export function ProgressBar({
  value,
  max,
  tone = 'cyan',
  className,
  showLabel = false,
}: {
  value: number;
  max: number;
  tone?: 'cyan' | 'teal' | 'amber' | 'rose' | 'violet' | 'blue';
  className?: string;
  showLabel?: boolean;
}) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  const barTone: Record<string, string> = {
    cyan: 'bg-clinical-cyan',
    teal: 'bg-clinical-teal',
    amber: 'bg-clinical-amber',
    rose: 'bg-clinical-rose',
    violet: 'bg-clinical-violet',
    blue: 'bg-clinical-blue',
  };
  return (
    <div className={cn('w-full', className)}>
      <div className="h-2 w-full rounded-full bg-[#1C2740] overflow-hidden border border-[#25324A]">
        <div
          className={cn('h-full rounded-full transition-all duration-500', barTone[tone])}
          style={{ width: `${pct}%` }}
        />
      </div>
      {showLabel && (
        <div className="mt-1 text-[11px] text-[#7E8CA2] font-mono">
          {value} / {max} ({Math.round(pct)}%)
        </div>
      )}
    </div>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
  description,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label?: string;
  description?: string;
}) {
  return (
    <label className="flex items-start gap-3 cursor-pointer select-none">
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        className="toggle mt-0.5"
        data-checked={checked}
        onClick={() => onChange(!checked)}
      >
        <span className="sr-only">{label || 'Toggle'}</span>
      </button>
      {(label || description) && (
        <div>
          {label && <div className="text-sm text-[#E4E9F1] font-medium">{label}</div>}
          {description && <div className="text-xs text-[#7E8CA2] mt-0.5">{description}</div>}
        </div>
      )}
    </label>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="card p-8 sm:p-10 text-center flex flex-col items-center">
      {icon && (
        <div className="mb-4 p-3 rounded-2xl bg-obsidian-700 border border-[#2A3650] text-[#7E8CA2]">
          {icon}
        </div>
      )}
      <h3 className="text-base font-semibold text-[#E8EDF4]">{title}</h3>
      {description && <p className="text-sm text-[#7E8CA2] mt-1.5 max-w-md">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  children,
  wide = false,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  wide?: boolean;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-[2px]" onClick={onClose} />
      <div
        className={cn(
          'relative w-full bg-obsidian-800 border border-[#2A3650] rounded-t-2xl sm:rounded-2xl shadow-2xl max-h-[92vh] overflow-hidden flex flex-col',
          wide ? 'sm:max-w-4xl' : 'sm:max-w-2xl'
        )}
      >
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-[#243047]">
          <h2 className="text-lg font-semibold text-[#F0F4FA]">{title}</h2>
          <button onClick={onClose} className="btn-ghost btn-sm !p-2" aria-label="Close">
            <X size={18} />
          </button>
        </div>
        <div className="overflow-y-auto p-5">{children}</div>
      </div>
    </div>
  );
}

export function Field({
  label,
  htmlFor,
  children,
  hint,
  error,
  className,
}: {
  label: string;
  htmlFor?: string;
  children: React.ReactNode;
  hint?: string;
  error?: string;
  className?: string;
}) {
  return (
    <div className={className}>
      <label htmlFor={htmlFor} className="label">
        {label}
      </label>
      {children}
      {hint && !error && <p className="mt-1.5 text-[11px] text-[#6F7F96]">{hint}</p>}
      {error && <p className="mt-1.5 text-[11px] text-clinical-rose">{error}</p>}
    </div>
  );
}

export function SegmentedControl<T extends string>({
  value,
  onChange,
  options,
  className,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
  className?: string;
}) {
  return (
    <div className={cn('inline-flex bg-obsidian-900 border border-[#2A3650] rounded-xl p-1 gap-1', className)}>
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          onClick={() => onChange(opt.value)}
          className={cn(
            'px-3 py-1.5 text-xs font-semibold rounded-lg transition-all',
            value === opt.value
              ? 'bg-clinical-cyan/15 text-clinical-cyan border border-clinical-cyan/25'
              : 'text-[#8A96A8] hover:text-[#D6DEE9] hover:bg-obsidian-700 border border-transparent'
          )}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

export function SectionHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-4 mb-4">
      <div>
        <h2 className="section-title">{title}</h2>
        {subtitle && <p className="text-sm text-[#7E8CA2] mt-0.5">{subtitle}</p>}
      </div>
      {action && <div className="flex-shrink-0">{action}</div>}
    </div>
  );
}
