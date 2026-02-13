'use client';

import { Slider } from '@/components/ui/slider';
import { Label } from '@/components/ui/label';
import { DimensionWeights, DIMENSION_LABELS, DIMENSION_KEYS } from '@/types';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { SlidersHorizontal } from 'lucide-react';

interface WeightSlidersProps {
  weights: DimensionWeights;
  onChange: (weights: DimensionWeights) => void;
  disabled?: boolean;
}

export function WeightSliders({ weights, onChange, disabled }: WeightSlidersProps) {
  const totalWeight = Object.values(weights).reduce((a, b) => a + b, 0);

  function handleChange(key: keyof DimensionWeights, value: number) {
    onChange({ ...weights, [key]: value });
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-sm flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4" />
          维度权重
          <span className="text-xs text-gray-400 font-normal ml-auto">
            总和: {totalWeight}
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {DIMENSION_KEYS.map((key) => (
          <div key={key} className="space-y-1">
            <div className="flex items-center justify-between">
              <Label className="text-xs">{DIMENSION_LABELS[key]}</Label>
              <span className="text-xs font-mono text-gray-500 w-8 text-right">
                {weights[key]}
              </span>
            </div>
            <Slider
              value={[weights[key]]}
              onValueChange={([v]) => handleChange(key, v)}
              min={0}
              max={50}
              step={1}
              disabled={disabled}
              className="cursor-pointer"
            />
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
