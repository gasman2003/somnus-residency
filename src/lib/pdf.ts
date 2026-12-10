import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { db } from '../db/database';
import { computeAcgmeTargets, computeProcedureCounts, computeAirwayCounts, computeLeaveUsed, computeTotalAnesthesiaMinutes } from './calculations';
import { formatDate, formatMinutes, todayISO } from './utils';

function addSectionTitle(doc: jsPDF, title: string, y: number): number {
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(20, 40, 60);
  doc.text(title, 14, y);
  doc.setDrawColor(45, 212, 212);
  doc.setLineWidth(0.4);
  doc.line(14, y + 1.5, 196, y + 1.5);
  return y + 6;
}

function ensureSpace(doc: jsPDF, y: number, needed: number): number {
  const pageH = doc.internal.pageSize.getHeight();
  if (y + needed > pageH - 16) {
    doc.addPage();
    return 18;
  }
  return y;
}

export async function generateCredentialingReport(): Promise<void> {
  const [cases, cpd, academics, scholarly, leaves, settings, milestones] = await Promise.all([
    db.cases.toArray(),
    db.cpd.toArray(),
    db.academics.toArray(),
    db.scholarly.toArray(),
    db.leaves.toArray(),
    db.settings.get('settings'),
    db.milestones.toArray(),
  ]);

  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  let y = 16;

  // Header band
  doc.setFillColor(9, 13, 22);
  doc.rect(0, 0, pageW, 36, 'F');
  doc.setFillColor(45, 212, 212);
  doc.rect(0, 36, pageW, 1.2, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(255, 255, 255);
  doc.text('AetherLog', 14, 15);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(170, 210, 215);
  doc.text('Anesthesia Residency Portfolio — Credentialing Summary', 14, 22);

  doc.setFontSize(9);
  doc.setTextColor(200, 210, 220);
  const residentLine = settings?.residentName
    ? `Resident: ${settings.residentName}${settings.programName ? `  |  Program: ${settings.programName}` : ''}${settings.pgyLevel ? `  |  Level: ${settings.pgyLevel}` : ''}`
    : 'Resident: (not set — configure in Settings)';
  doc.text(residentLine, 14, 29);
  doc.text(`Generated: ${formatDate(todayISO())}  |  DE-IDENTIFIED: no patient names/MRNs/DOBs`, 14, 33.5);

  y = 44;

  // Overview stats
  const totalMinutes = computeTotalAnesthesiaMinutes(cases);
  const leaveUsed = computeLeaveUsed(leaves);
  const overviewRows = [
    ['Total cases logged', String(cases.length)],
    ['Total anesthesia time', formatMinutes(totalMinutes)],
    ['CPD/CME records', String(cpd.length)],
    ['CPD/CME credits (sum)', String(cpd.reduce((s, r) => s + (r.credits || 0), 0))],
    ['Academic activities', `${academics.length} (${academics.filter((a) => a.direction === 'Delivered').length} delivered / ${academics.filter((a) => a.direction === 'Attended').length} attended)`],
    ['Scholarly projects', String(scholarly.length)],
    ['Leave used (working days)', `${leaveUsed} / 60 ABA cap`],
    ['Milestone assessments', String(milestones.length)],
  ];

  y = addSectionTitle(doc, 'Portfolio Overview', y);
  autoTable(doc, {
    startY: y,
    head: [['Metric', 'Value']],
    body: overviewRows,
    theme: 'grid',
    styles: { fontSize: 9, cellPadding: 2, textColor: [30, 40, 50] },
    headStyles: { fillColor: [15, 28, 45], textColor: [255, 255, 255], fontStyle: 'bold' },
    columnStyles: { 0: { cellWidth: 90 }, 1: { cellWidth: 90 } },
    margin: { left: 14, right: 14 },
  });
  // @ts-ignore
  y = (doc as any).lastAutoTable.finalY + 8;

  // ACGME targets
  y = ensureSpace(doc, y, 60);
  y = addSectionTitle(doc, 'ACGME Case / Procedure Minimums', y);
  const targets = computeAcgmeTargets(cases, settings?.acgmeTargets);
  autoTable(doc, {
    startY: y,
    head: [['Category', 'Count', 'Target', 'Status', '%']],
    body: targets.map((t) => {
      const pct = t.target > 0 ? Math.min(999, Math.round((t.count / t.target) * 100)) : 0;
      const status = t.count >= t.target ? 'MET' : t.count >= t.target * 0.7 ? 'IN PROGRESS' : 'BEHIND';
      return [t.label, String(t.count), String(t.target), status, `${pct}%`];
    }),
    theme: 'grid',
    styles: { fontSize: 8.5, cellPadding: 1.8, textColor: [30, 40, 50] },
    headStyles: { fillColor: [15, 28, 45], textColor: [255, 255, 255], fontStyle: 'bold' },
    columnStyles: { 0: { cellWidth: 72 }, 1: { cellWidth: 18, halign: 'center' }, 2: { cellWidth: 18, halign: 'center' }, 3: { cellWidth: 28, halign: 'center' }, 4: { cellWidth: 16, halign: 'center' } },
    didParseCell: (data) => {
      if (data.section === 'body' && data.column.index === 3) {
        const v = String(data.cell.raw);
        if (v === 'MET') {
          data.cell.styles.textColor = [22, 140, 90];
          data.cell.styles.fontStyle = 'bold';
        } else if (v === 'BEHIND') {
          data.cell.styles.textColor = [200, 60, 70];
          data.cell.styles.fontStyle = 'bold';
        } else {
          data.cell.styles.textColor = [180, 120, 20];
        }
      }
    },
    margin: { left: 14, right: 14 },
  });
  // @ts-ignore
  y = (doc as any).lastAutoTable.finalY + 8;

  // Procedure breakdown
  y = ensureSpace(doc, y, 50);
  y = addSectionTitle(doc, 'Procedure Log (Credentialing)', y);
  const procCounts = computeProcedureCounts(cases);
  const procRows = Array.from(procCounts.entries())
    .sort((a, b) => b[1].total - a[1].total)
    .map(([name, v]) => [name, String(v.total), String(v.success), v.total ? `${Math.round((v.success / v.total) * 100)}%` : '—', String(v.usGuided)]);
  if (procRows.length === 0) procRows.push(['No procedures logged yet', '—', '—', '—', '—']);
  autoTable(doc, {
    startY: y,
    head: [['Procedure', 'Total', 'Successful', 'Success %', 'US-guided']],
    body: procRows,
    theme: 'grid',
    styles: { fontSize: 8.5, cellPadding: 1.8, textColor: [30, 40, 50] },
    headStyles: { fillColor: [15, 28, 45], textColor: [255, 255, 255], fontStyle: 'bold' },
    columnStyles: { 0: { cellWidth: 70 }, 1: { cellWidth: 18, halign: 'center' }, 2: { cellWidth: 22, halign: 'center' }, 3: { cellWidth: 22, halign: 'center' }, 4: { cellWidth: 22, halign: 'center' } },
    margin: { left: 14, right: 14 },
  });
  // @ts-ignore
  y = (doc as any).lastAutoTable.finalY + 8;

  // Airway
  y = ensureSpace(doc, y, 40);
  y = addSectionTitle(doc, 'Airway Management Summary', y);
  const airway = computeAirwayCounts(cases);
  const airwayRows = Array.from(airway.counts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([name, n]) => [name, String(n)]);
  airwayRows.push(['Difficult airway flags', String(airway.difficult)]);
  if (airwayRows.length === 1) airwayRows.unshift(['No airway records logged yet', '—']);
  autoTable(doc, {
    startY: y,
    head: [['Airway / Event', 'Count']],
    body: airwayRows,
    theme: 'grid',
    styles: { fontSize: 8.5, cellPadding: 1.8, textColor: [30, 40, 50] },
    headStyles: { fillColor: [15, 28, 45], textColor: [255, 255, 255], fontStyle: 'bold' },
    columnStyles: { 0: { cellWidth: 110 }, 1: { cellWidth: 30, halign: 'center' } },
    margin: { left: 14, right: 14 },
  });
  // @ts-ignore
  y = (doc as any).lastAutoTable.finalY + 8;

  // CPD summary
  y = ensureSpace(doc, y, 40);
  y = addSectionTitle(doc, 'CPD / CME Summary', y);
  const cpdRows = cpd
    .slice()
    .sort((a, b) => (b.dateCompleted || '').localeCompare(a.dateCompleted || ''))
    .slice(0, 20)
    .map((r) => [formatDate(r.dateCompleted), r.title, r.category, String(r.credits), r.expiryDate ? formatDate(r.expiryDate) : '—']);
  if (cpdRows.length === 0) cpdRows.push(['—', 'No CPD records logged yet', '—', '—', '—']);
  autoTable(doc, {
    startY: y,
    head: [['Date', 'Title', 'Category', 'Credits', 'Expiry']],
    body: cpdRows,
    theme: 'grid',
    styles: { fontSize: 8, cellPadding: 1.6, textColor: [30, 40, 50] },
    headStyles: { fillColor: [15, 28, 45], textColor: [255, 255, 255], fontStyle: 'bold' },
    columnStyles: { 0: { cellWidth: 24 }, 1: { cellWidth: 72 }, 2: { cellWidth: 34 }, 3: { cellWidth: 16, halign: 'center' }, 4: { cellWidth: 24 } },
    margin: { left: 14, right: 14 },
  });
  // @ts-ignore
  y = (doc as any).lastAutoTable.finalY + 8;

  // Scholarly
  y = ensureSpace(doc, y, 40);
  y = addSectionTitle(doc, 'Scholarly Activity / QI / Research', y);
  const scholRows = scholarly
    .slice()
    .sort((a, b) => (b.startDate || '').localeCompare(a.startDate || ''))
    .map((s) => [s.track, s.title, s.role, s.status, s.targetJournalOrConference || '—']);
  if (scholRows.length === 0) scholRows.push(['—', 'No scholarly projects logged yet', '—', '—', '—']);
  autoTable(doc, {
    startY: y,
    head: [['Track', 'Title', 'Role', 'Status', 'Target']],
    body: scholRows,
    theme: 'grid',
    styles: { fontSize: 8, cellPadding: 1.6, textColor: [30, 40, 50] },
    headStyles: { fillColor: [15, 28, 45], textColor: [255, 255, 255], fontStyle: 'bold' },
    columnStyles: { 0: { cellWidth: 30 }, 1: { cellWidth: 58 }, 2: { cellWidth: 28 }, 3: { cellWidth: 30 }, 4: { cellWidth: 30 } },
    margin: { left: 14, right: 14 },
  });

  // Footer on each page
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    const ph = doc.internal.pageSize.getHeight();
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(120, 130, 140);
    doc.text('AetherLog — de-identified local record. Verify requirements with your program/board.', 14, ph - 8);
    doc.text(`Page ${i} of ${pageCount}`, pageW - 14, ph - 8, { align: 'right' });
  }

  doc.save(`aetherlog-credentialing-report-${todayISO()}.pdf`);
}
