'use client';

import {
  Radar,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  ResponsiveContainer,
  Legend,
  Tooltip,
} from 'recharts';
import type { Candidate, CandidateScores, DimensionConfig, DimensionWeights } from '@/types';

const COLORS = [
  '#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6',
  '#ec4899', '#14b8a6', '#f97316',
];

interface CandidateRadarChartProps {
  candidates: Candidate[];
  dimensions: DimensionConfig[];
  weights: DimensionWeights;
}

export function CandidateRadarChart({ candidates, dimensions, weights }: CandidateRadarChartProps) {
  const scored = candidates.filter((c) => c.ai_scores);
  if (scored.length === 0) {
    return <div className="text-center py-8 text-gray-400 text-sm">暂无已评分的候选人</div>;
  }

  const data = dimensions.map((dim) => {
    const entry: Record<string, any> = {
      dimension: dim.label,
      weight: weights[dim.key] ?? 0,
    };
    scored.forEach((c) => {
      const scores = c.ai_scores as CandidateScores;
      const name = c.parsed_data ? (c.parsed_data as any).name : c.file_name;
      entry[name] = scores[dim.key] ?? 0;
    });
    return entry;
  });

  const candidateNames = scored.map((c) =>
    c.parsed_data ? (c.parsed_data as any).name : c.file_name
  );

  return (
    <ResponsiveContainer width="100%" height={400}>
      <RadarChart data={data} cx="50%" cy="50%" outerRadius="75%">
        <PolarGrid stroke="#e5e7eb" />
        <PolarAngleAxis
          dataKey="dimension"
          tick={{ fontSize: 12, fill: '#6b7280' }}
        />
        <PolarRadiusAxis
          angle={90}
          domain={[0, 100]}
          tick={{ fontSize: 10, fill: '#9ca3af' }}
        />
        {candidateNames.map((name, i) => (
          <Radar
            key={name}
            name={name}
            dataKey={name}
            stroke={COLORS[i % COLORS.length]}
            fill={COLORS[i % COLORS.length]}
            fillOpacity={0.15}
            strokeWidth={2}
          />
        ))}
        <Legend
          wrapperStyle={{ fontSize: 12 }}
        />
        <Tooltip
          contentStyle={{ fontSize: 12, borderRadius: 8 }}
        />
      </RadarChart>
    </ResponsiveContainer>
  );
}
