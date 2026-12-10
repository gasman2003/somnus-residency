import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/database';
import type { ActiveTimerState } from '../db/schema';
import { uid, nowISO } from './utils';

export function useActiveTimer() {
  return useLiveQuery(() => db.timer.get('active'), [], undefined);
}

export function getElapsedMs(timer: ActiveTimerState | undefined | null, now = Date.now()): number {
  if (!timer) return 0;
  let ms = timer.accumulatedMs || 0;
  if (timer.isRunning && timer.lastResumedAt) {
    ms += Math.max(0, now - new Date(timer.lastResumedAt).getTime());
  }
  return ms;
}

export function useElapsedMs(timer: ActiveTimerState | undefined | null): number {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!timer?.isRunning) {
      setNow(Date.now());
      return;
    }
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [timer?.isRunning, timer?.lastResumedAt, timer?.accumulatedMs]);
  return getElapsedMs(timer, now);
}

export async function startTimer(caseDraftId?: string): Promise<void> {
  const existing = await db.timer.get('active');
  if (existing && existing.isRunning) return;
  const now = nowISO();
  const record: ActiveTimerState = {
    id: 'active',
    caseDraftId: caseDraftId || existing?.caseDraftId || uid(),
    startedAt: existing?.startedAt || now,
    isRunning: true,
    accumulatedMs: existing?.accumulatedMs || 0,
    lastResumedAt: now,
    milestones: existing?.milestones || {},
  };
  await db.timer.put(record);
}

export async function pauseTimer(): Promise<void> {
  const t = await db.timer.get('active');
  if (!t || !t.isRunning) return;
  const now = Date.now();
  const added = t.lastResumedAt ? Math.max(0, now - new Date(t.lastResumedAt).getTime()) : 0;
  await db.timer.put({
    ...t,
    isRunning: false,
    accumulatedMs: (t.accumulatedMs || 0) + added,
    lastResumedAt: undefined,
  });
}

export async function resumeTimer(): Promise<void> {
  const t = await db.timer.get('active');
  if (!t || t.isRunning) return;
  await db.timer.put({
    ...t,
    isRunning: true,
    lastResumedAt: nowISO(),
  });
}

export async function stopTimer(): Promise<{ elapsedMs: number; milestones: ActiveTimerState['milestones']; caseDraftId: string } | null> {
  const t = await db.timer.get('active');
  if (!t) return null;
  const elapsedMs = getElapsedMs(t, Date.now());
  const result = { elapsedMs, milestones: t.milestones, caseDraftId: t.caseDraftId };
  await db.timer.delete('active');
  return result;
}

export async function resetTimer(): Promise<void> {
  await db.timer.delete('active');
}

export async function markTimerMilestone(key: keyof ActiveTimerState['milestones']): Promise<void> {
  const t = await db.timer.get('active');
  if (!t) return;
  const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
  await db.timer.put({
    ...t,
    milestones: { ...t.milestones, [key]: t.milestones[key] || time },
  });
}
