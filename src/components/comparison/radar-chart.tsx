'use client';

import { useState } from 'react';
import {
  Radar,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import { calculateWeightedScore } from '@/lib/constants';
import type { Candidate, CandidateScores, DimensionConfig, DimensionWeights } from '@/types';

const COLORS = [
  '#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6',
  '#ec4899', '#14b8a6', '#f97316',
];

const BG_COLORS = [
  'rgba(59,130,246,0.08)', 'rgba(16,185,129,0.08)', 'rgba(245,158,11,0.08)', 'rgba(239,68,68,0.08)',
  'rgba(139,92,246,0.08)', 'rgba(236,72,153,0.08)', 'rgba(20,184,166,0.08)', 'rgba(249,115,22,0.08)',
];

interface CandidateRadarChartProps {
  candidates: Candidate[];
  dimensions: DimensionConfig[];
  weights: DimensionWeights;
}

function getName(c: Candidate): string {
  return c.parsed_data ? (c.parsed_data as any).name : c.file_name;
}

function CustomTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white border border-gray-200 rounded-xl shadow-lg px-4 py-3 text-sm">
      <p className="font-semibold text-gray-700 mb-1.5">{label}</p>
      {payload.map((p: any, i: number) => (
        <div key={i} className="flex items-center gap-2 py-0.5">
          <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: p.color }} />
          <span className="text-gray-600">{p.name}:</span>
          <span className="font-semibold text-gray-900">{p.value} 分</span>
        </div>
      ))}
    </div>
  );
}

/** Single candidate radar card */
function SingleRadarCard({
  candidate,
  dimensions,
  weights,
  color,
  bgColor,
  rank,
}: {
  candidate: Candidate;
  dimensions: DimensionConfig[];
  weights: DimensionWeights;
  color: string;
  bgColor: string;
  rank: number;
}) {
  const scores = candidate.ai_scores as CandidateScores;
  const total = calculateWeightedScore(scores, weights);
  const name = getName(candidate);

  const data = dimensions.map((dim) => ({
    dimension: dim.label,
    score: scores[dim.key] ?? 0,
    fullMark: 100,
  }));

  return (
    <div
      className="rounded-2xl border-2 p-4 transition-all hover:shadow-md"
      style={{ borderColor: color, backgroundColor: bgColor }}
    >
      {/* Header */}
      <div className="flex items-center justify-between mb-1">
        <div className="flex items-center gap-2">
          <span
            className="w-7 h-7 rounded-full flex items-center justify-center text-white text-xs font-bold"
            style={{ backgroundColor: color }}
          >
            {rank}
          </span>
          <span className="font-semibold text-gray-800 text-sm truncate max-w-[120px]">{name}</span>
        </div>
        <div className="text-right">
          <span className="text-2xl font-bold" style={{ color }}>{total}</span>
          <span className="text-xs text-gray-400 ml-0.5">分</span>
        </div>
      </div>

      {/* Radar */}
      <ResponsiveContainer width="100%" height={220}>
        <RadarChart data={data} cx="50%" cy="50%" outerRadius="70%">
          <PolarGrid stroke="#e5e7eb" strokeWidth={0.8} />
          <PolarAngleAxis
            dataKey="dimension"
            tick={{ fontSize: 11, fill: '#6b7280', fontWeight: 500 }}
            tickLine={false}
          />
          <PolarRadiusAxis
            angle={90}
            domain={[0, 100]}
            tickCount={3}
            tick={{ fontSize: 9, fill: '#d1d5db' }}
            axisLine={false}
          />
          <Radar
            dataKey="score"
            stroke={color}
            fill={color}
            fillOpacity={0.2}
            strokeWidth={2.5}
            dot={{ r: 4, fill: color, strokeWidth: 0 }}
          />
          <Tooltip content={<CustomTooltip />} />
        </RadarChart>
      </ResponsiveContainer>

      {/* Score breakdown */}
      <div className="grid grid-cols-2 gap-x-3 gap-y-1 mt-1 px-1">
        {dimensions.map((dim) => {
          const val = scores[dim.key] ?? 0;
          return (
            <div key={dim.key} className="flex items-center justify-between text-xs">
              <span className="text-gray-500 truncate">{dim.label}</span>
              <div className="flex items-center gap-1.5">
                <div className="w-12 h-1.5 rounded-full bg-gray-200 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{ width: `${val}%`, backgroundColor: color }}
                  />
                </div>
                <span className="font-medium text-gray-700 w-5 text-right">{val}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Combined overlay radar */
function CombinedRadar({
  scored,
  dimensions,
  weights,
}: {
  scored: Candidate[];
  dimensions: DimensionConfig[];
  weights: DimensionWeights;
}) {
  const candidateNames = scored.map(getName);
  const data = dimensions.map((dim) => {
    const entry: Record<string, any> = { dimension: dim.label };
    scored.forEach((c) => {
      const scores = c.ai_scores as CandidateScores;
      entry[getName(c)] = scores[dim.key] ?? 0;
    });
    return entry;
  });

  return (
    <ResponsiveContainer width="100%" height={420}>
      <RadarChart data={data} cx="50%" cy="50%" outerRadius="72%">
        <PolarGrid stroke="#e5e7eb" strokeWidth={0.8} />
        <PolarAngleAxis
          dataKey="dimension"
          tick={{ fontSize: 13, fill: '#374151', fontWeight: 600 }}
          tickLine={false}
        />
        <PolarRadiusAxis
          angle={90}
          domain={[0, 100]}
          tickCount={5}
          tick={{ fontSize: 10, fill: '#d1d5db' }}
          axisLine={false}
        />
        {candidateNames.map((name, i) => (
          <Radar
            key={name}
            name={name}
            dataKey={name}
            stroke={COLORS[i % COLORS.length]}
            fill={COLORS[i % COLORS.length]}
            fillOpacity={0.1}
            strokeWidth={2.5}
            dot={{ r: 3.5, fill: COLORS[i % COLORS.length], strokeWidth: 0 }}
          />
        ))}
        <Tooltip content={<CustomTooltip />} />
      </RadarChart>
    </ResponsiveContainer>
  );
}

export function CandidateRadarChart({ candidates, dimensions, weights }: CandidateRadarChartProps) {
  const [view, setView] = useState<'grid' | 'overlay'>('grid');
  const scored = candidates
    .filter((c) => c.ai_scores)
    .sort((a, b) => {
      const sa = calculateWeightedScore(a.ai_scores as CandidateScores, weights);
      const sb = calculateWeightedScore(b.ai_scores as CandidateScores, weights);
      return sb - sa;
    });

  if (scored.length === 0) {
    return <div className="text-center py-8 text-gray-400 text-sm">暂无已评分的候选人</div>;
  }

  return (
    <div>
      {/* View toggle */}
      <div className="flex items-center justify-between mb-4 mt-2">
        <div className="flex items-center gap-3">
          {/* Legend */}
          <div className="flex flex-wrap gap-3">
            {scored.map((c, i) => (
              <div key={c.id} className="flex items-center gap-1.5 text-xs">
                <span
                  className="w-3 h-3 rounded-full"
                  style={{ backgroundColor: COLORS[i % COLORS.length] }}
                />
                <span className="text-gray-600 font-medium">{getName(c)}</span>
                <span className="text-gray-400">
                  ({calculateWeightedScore(c.ai_scores as CandidateScores, weights)}分)
                </span>
              </div>
            ))}
          </div>
        </div>
        <div className="flex rounded-lg border border-gray-200 overflow-hidden text-xs">
          <button
            onClick={() => setView('grid')}
            className={`px-3 py-1.5 transition-colors ${
              view === 'grid' ? 'bg-blue-500 text-white' : 'bg-white text-gray-600 hover:bg-gray-50'
            }`}
          >
            独立对比
          </button>
          <button
            onClick={() => setView('overlay')}
            className={`px-3 py-1.5 transition-colors ${
              view === 'overlay' ? 'bg-blue-500 text-white' : 'bg-white text-gray-600 hover:bg-gray-50'
            }`}
          >
            叠加对比
          </button>
        </div>
      </div>

      {view === 'grid' ? (
        <div className={`grid gap-4 ${
          scored.length === 1 ? 'grid-cols-1 max-w-md mx-auto' :
          scored.length === 2 ? 'grid-cols-2' :
          scored.length <= 4 ? 'grid-cols-2 lg:grid-cols-2' :
          'grid-cols-2 lg:grid-cols-3'
        }`}>
          {scored.map((c, i) => (
            <SingleRadarCard
              key={c.id}
              candidate={c}
              dimensions={dimensions}
              weights={weights}
              color={COLORS[i % COLORS.length]}
              bgColor={BG_COLORS[i % BG_COLORS.length]}
              rank={i + 1}
            />
          ))}
        </div>
      ) : (
        <CombinedRadar scored={scored} dimensions={dimensions} weights={weights} />
      )}
    </div>
  );
}
