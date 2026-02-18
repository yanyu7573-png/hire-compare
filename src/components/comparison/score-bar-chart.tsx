'use client';

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
  LabelList,
} from 'recharts';
import { calculateWeightedScore } from '@/lib/constants';
import type { Candidate, CandidateScores, DimensionWeights } from '@/types';

const COLORS = [
  '#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6',
  '#ec4899', '#14b8a6', '#f97316',
];

interface ScoreBarChartProps {
  candidates: Candidate[];
  weights: DimensionWeights;
}

export function ScoreBarChart({ candidates, weights }: ScoreBarChartProps) {
  const scored = candidates.filter((c) => c.ai_scores);
  if (scored.length === 0) {
    return <div className="text-center py-8 text-gray-400 text-sm">暂无已评分的候选人</div>;
  }

  const data = scored
    .map((c) => {
      const scores = c.ai_scores as CandidateScores;
      const total = calculateWeightedScore(scores, weights);
      return {
        name: c.parsed_data ? (c.parsed_data as any).name : c.file_name,
        score: total,
        candidateId: c.id,
      };
    })
    .sort((a, b) => b.score - a.score);

  return (
    <ResponsiveContainer width="100%" height={Math.max(300, data.length * 52 + 60)}>
      <BarChart data={data} layout="vertical" margin={{ left: 10, right: 40, top: 10, bottom: 10 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
        <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 12 }} />
        <YAxis
          type="category"
          dataKey="name"
          width={100}
          tick={{ fontSize: 12 }}
        />
        <Tooltip
          contentStyle={{ fontSize: 12, borderRadius: 8 }}
          formatter={(value) => [`${value} 分`, '加权总分']}
        />
        <Bar dataKey="score" radius={[0, 6, 6, 0]} barSize={28}>
          {data.map((_, i) => (
            <Cell key={i} fill={COLORS[i % COLORS.length]} />
          ))}
          <LabelList dataKey="score" position="right" style={{ fontSize: 12, fontWeight: 600 }} />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
