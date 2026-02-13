import * as XLSX from 'xlsx';
import { Candidate, CandidateScores, DimensionWeights, DIMENSION_KEYS, DIMENSION_LABELS } from '@/types';
import { calculateWeightedScore } from '@/lib/constants';

export function generateComparisonExcel(
  projectName: string,
  candidates: Candidate[],
  weights: DimensionWeights
): Buffer {
  const wb = XLSX.utils.book_new();

  const scoredCandidates = candidates
    .filter((c) => c.ai_scores)
    .map((c) => {
      const scores = c.ai_scores as CandidateScores;
      const weighted = calculateWeightedScore(scores as any, weights);
      return { candidate: c, scores, weighted };
    })
    .sort((a, b) => b.weighted - a.weighted);

  // Sheet 1: Overview
  const overviewData: any[][] = [
    ['对比总览 - ' + projectName],
    ['生成时间', new Date().toLocaleDateString('zh-CN')],
    [],
    [
      '排名',
      '姓名',
      '加权总分',
      ...DIMENSION_KEYS.map((k) => DIMENSION_LABELS[k]),
      '亮点',
    ],
  ];

  scoredCandidates.forEach((s, i) => {
    const name = (s.candidate.parsed_data as any)?.name || s.candidate.file_name;
    overviewData.push([
      i + 1,
      name,
      s.weighted,
      ...DIMENSION_KEYS.map((k) => s.scores[k] || 0),
      (s.candidate.highlights || []).join(', '),
    ]);
  });

  const ws1 = XLSX.utils.aoa_to_sheet(overviewData);
  XLSX.utils.book_append_sheet(wb, ws1, '对比总览');

  // Sheet 2: Detailed scores with reasons
  const detailData: any[][] = [
    ['详细评分'],
    [],
    ['候选人', '维度', '分数', '评分理由'],
  ];

  for (const s of scoredCandidates) {
    const name = (s.candidate.parsed_data as any)?.name || s.candidate.file_name;
    const reasons = (s.candidate.ai_score_reasons as any) || {};
    for (const key of DIMENSION_KEYS) {
      detailData.push([
        name,
        DIMENSION_LABELS[key],
        s.scores[key] || 0,
        reasons[key] || '',
      ]);
    }
    detailData.push([]); // blank row between candidates
  }

  const ws2 = XLSX.utils.aoa_to_sheet(detailData);
  XLSX.utils.book_append_sheet(wb, ws2, '详细评分');

  // Sheet 3: Candidate details
  const detailsData: any[][] = [
    ['候选人详情'],
    [],
  ];

  for (const s of scoredCandidates) {
    const parsed = s.candidate.parsed_data as any;
    if (!parsed) continue;

    detailsData.push(['姓名', parsed.name || '']);
    detailsData.push(['邮箱', parsed.email || '']);
    detailsData.push(['电话', parsed.phone || '']);
    detailsData.push(['所在地', parsed.location || '']);
    detailsData.push(['技能', (parsed.skills || []).join(', ')]);
    detailsData.push(['AI评语', s.candidate.ai_summary || '']);

    if (parsed.experience?.length) {
      detailsData.push(['工作经历', '']);
      for (const exp of parsed.experience) {
        detailsData.push(['', `${exp.title} @ ${exp.company} (${exp.start_date}-${exp.end_date || '至今'})`]);
      }
    }

    if (parsed.education?.length) {
      detailsData.push(['教育背景', '']);
      for (const edu of parsed.education) {
        detailsData.push(['', `${edu.school} - ${edu.degree} ${edu.major}`]);
      }
    }

    detailsData.push([], []); // blank rows
  }

  const ws3 = XLSX.utils.aoa_to_sheet(detailsData);
  XLSX.utils.book_append_sheet(wb, ws3, '候选人详情');

  const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
  return Buffer.from(buf);
}
