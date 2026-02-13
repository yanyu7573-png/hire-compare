import { jsPDF } from 'jspdf';
import 'jspdf-autotable';
import { Candidate, CandidateScores, DimensionWeights, DIMENSION_KEYS, DIMENSION_LABELS } from '@/types';
import { calculateWeightedScore } from '@/lib/constants';

declare module 'jspdf' {
  interface jsPDF {
    autoTable: (options: any) => jsPDF;
  }
}

export function generateComparisonPDF(
  projectName: string,
  candidates: Candidate[],
  weights: DimensionWeights
): Buffer {
  const doc = new jsPDF({ orientation: 'landscape' });

  // Title
  doc.setFontSize(18);
  doc.text(`HireCompare - ${projectName}`, 14, 20);
  doc.setFontSize(10);
  doc.text(`Generated: ${new Date().toLocaleDateString('zh-CN')}`, 14, 28);

  // Prepare table data
  const scoredCandidates = candidates
    .filter((c) => c.ai_scores)
    .map((c) => {
      const scores = c.ai_scores as CandidateScores;
      const weighted = calculateWeightedScore(scores as any, weights);
      return { candidate: c, scores, weighted };
    })
    .sort((a, b) => b.weighted - a.weighted);

  const headers = [
    'Dimension / Candidate',
    ...scoredCandidates.map(
      (s) => (s.candidate.parsed_data as any)?.name || s.candidate.file_name
    ),
  ];

  const body: any[][] = [];

  // Weighted total row
  body.push([
    'Weighted Total',
    ...scoredCandidates.map((s) => s.weighted.toString()),
  ]);

  // Dimension rows
  for (const key of DIMENSION_KEYS) {
    body.push([
      DIMENSION_LABELS[key],
      ...scoredCandidates.map((s) => s.scores[key]?.toString() || '-'),
    ]);
  }

  // Highlights row
  body.push([
    'Highlights',
    ...scoredCandidates.map((s) => (s.candidate.highlights || []).join(', ')),
  ]);

  doc.autoTable({
    head: [headers],
    body,
    startY: 35,
    styles: { fontSize: 8, cellPadding: 3 },
    headStyles: { fillColor: [59, 130, 246] },
    alternateRowStyles: { fillColor: [245, 247, 250] },
  });

  return Buffer.from(doc.output('arraybuffer'));
}
