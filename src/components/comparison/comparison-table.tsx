'use client';

import { useMemo } from 'react';
import Link from 'next/link';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import { ScoreBadge } from './score-badge';
import { HighlightTags } from './highlight-tags';
import { calculateWeightedScore, getScoreColor } from '@/lib/constants';
import type {
  Candidate,
  CandidateScores,
  DimensionConfig,
  DimensionWeights,
} from '@/types';
import { cn } from '@/lib/utils';
import { Trophy } from 'lucide-react';

interface ComparisonTableProps {
  candidates: Candidate[];
  weights: DimensionWeights;
  dimensions: DimensionConfig[];
  projectId: string;
}

interface RankedCandidate {
  candidate: Candidate;
  scores: CandidateScores;
  weightedTotal: number;
  rank: number;
}

export function ComparisonTable({ candidates, weights, dimensions, projectId }: ComparisonTableProps) {
  const ranked = useMemo(() => {
    const scored = candidates
      .filter((c) => c.ai_scores)
      .map((candidate) => {
        const scores = candidate.ai_scores as CandidateScores;
        const weightedTotal = calculateWeightedScore(scores, weights);
        return { candidate, scores, weightedTotal, rank: 0 };
      })
      .sort((a, b) => b.weightedTotal - a.weightedTotal);

    scored.forEach((item, i) => {
      item.rank = i + 1;
    });

    return scored;
  }, [candidates, weights]);

  // Find highest score per dimension
  const highestPerDimension = useMemo(() => {
    const result: Record<string, string> = {};
    for (const dim of dimensions) {
      let maxScore = -1;
      let maxId = '';
      for (const r of ranked) {
        const score = r.scores[dim.key] ?? 0;
        if (score > maxScore) {
          maxScore = score;
          maxId = r.candidate.id;
        }
      }
      result[dim.key] = maxId;
    }
    return result;
  }, [ranked, dimensions]);

  if (ranked.length === 0) {
    return (
      <div className="text-center py-12 text-gray-400">
        <p>没有可对比的候选人。请确保候选人已完成解析和评分。</p>
      </div>
    );
  }

  return (
    <ScrollArea className="w-full">
      <div className="min-w-[600px]">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="sticky left-0 z-10 bg-white min-w-[140px] border-r">
                评估维度
              </TableHead>
              {ranked.map((r) => (
                <TableHead key={r.candidate.id} className="text-center min-w-[150px]">
                  <div className="space-y-1">
                    <Link
                      href={`/projects/${projectId}/candidates/${r.candidate.id}`}
                      className="font-semibold text-blue-600 hover:underline block"
                    >
                      {r.candidate.parsed_data
                        ? (r.candidate.parsed_data as any).name
                        : r.candidate.file_name}
                    </Link>
                    <div className="flex items-center justify-center gap-1">
                      {r.rank <= 3 && (
                        <Trophy
                          className={cn(
                            'h-3.5 w-3.5',
                            r.rank === 1 && 'text-yellow-500',
                            r.rank === 2 && 'text-gray-400',
                            r.rank === 3 && 'text-orange-400'
                          )}
                        />
                      )}
                      <span className="text-xs text-gray-400">第{r.rank}名</span>
                    </div>
                  </div>
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {/* Weighted Total Row */}
            <TableRow className="bg-blue-50/50 font-semibold">
              <TableCell className="sticky left-0 z-10 bg-blue-50/50 border-r font-semibold">
                加权总分
              </TableCell>
              {ranked.map((r) => {
                const colors = getScoreColor(r.weightedTotal);
                return (
                  <TableCell key={r.candidate.id} className="text-center">
                    <span
                      className={cn(
                        'inline-flex items-center justify-center rounded-lg px-3 py-1.5 text-lg font-bold',
                        colors.bg,
                        colors.text
                      )}
                    >
                      {r.weightedTotal}
                    </span>
                  </TableCell>
                );
              })}
            </TableRow>

            {/* Dimension Rows */}
            {dimensions.map((dim) => (
              <TableRow key={dim.key}>
                <TableCell className="sticky left-0 z-10 bg-white border-r">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-sm">{dim.label}</span>
                    <span className="text-xs text-gray-400 font-mono">
                      x{weights[dim.key] ?? 0}
                    </span>
                  </div>
                </TableCell>
                {ranked.map((r) => {
                  const score = r.scores[dim.key] ?? 0;
                  const isHighest = highestPerDimension[dim.key] === r.candidate.id;
                  const reason = r.candidate.ai_score_reasons
                    ? (r.candidate.ai_score_reasons as any)[dim.key]
                    : null;
                  return (
                    <TableCell key={r.candidate.id} className="text-center">
                      <div className="space-y-1">
                        <div className="flex justify-center">
                          <ScoreBadge score={score} isHighest={isHighest} />
                        </div>
                        {reason && (
                          <p title={reason} className="text-xs text-gray-500 max-w-[180px] mx-auto line-clamp-2 cursor-help">
                            {reason}
                          </p>
                        )}
                      </div>
                    </TableCell>
                  );
                })}
              </TableRow>
            ))}

            {/* Highlights Row */}
            <TableRow>
              <TableCell className="sticky left-0 z-10 bg-white border-r font-medium text-sm">
                亮点标签
              </TableCell>
              {ranked.map((r) => (
                <TableCell key={r.candidate.id}>
                  <HighlightTags highlights={r.candidate.highlights || []} />
                </TableCell>
              ))}
            </TableRow>

            {/* Summary Row */}
            <TableRow>
              <TableCell className="sticky left-0 z-10 bg-white border-r font-medium text-sm">
                AI评语
              </TableCell>
              {ranked.map((r) => {
                const summary = r.candidate.ai_summary || '';
                const prosMatch = summary.match(/【优点】([\s\S]*?)(?=【不足】|$)/);
                const consMatch = summary.match(/【不足】([\s\S]*?)$/);
                const pros = prosMatch?.[1]?.trim();
                const cons = consMatch?.[1]?.trim();
                return (
                  <TableCell key={r.candidate.id}>
                    {pros || cons ? (
                      <div className="space-y-1.5 max-w-[200px]">
                        {pros && (
                          <div>
                            <span className="text-[10px] font-semibold text-green-600 uppercase tracking-wide">优点</span>
                            <p title={pros} className="text-xs text-gray-600 mt-0.5 line-clamp-3 cursor-help">{pros}</p>
                          </div>
                        )}
                        {cons && (
                          <div>
                            <span className="text-[10px] font-semibold text-red-500 uppercase tracking-wide">不足</span>
                            <p title={cons} className="text-xs text-gray-500 mt-0.5 line-clamp-3 cursor-help">{cons}</p>
                          </div>
                        )}
                      </div>
                    ) : (
                      <p title={summary} className="text-xs text-gray-600 max-w-[200px] line-clamp-3 cursor-help">
                        {summary || '暂无评语'}
                      </p>
                    )}
                  </TableCell>
                );
              })}
            </TableRow>
          </TableBody>
        </Table>
      </div>
      <ScrollBar orientation="horizontal" />
    </ScrollArea>
  );
}
