'use client';

import { useState } from 'react';
import { Slider } from '@/components/ui/slider';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { SlidersHorizontal, Plus, Trash2 } from 'lucide-react';
import type { DimensionConfig, DimensionWeights } from '@/types';

interface WeightSlidersProps {
  dimensions: DimensionConfig[];
  weights: DimensionWeights;
  onChange: (weights: DimensionWeights) => void;
  onDimensionsChange?: (dimensions: DimensionConfig[]) => void;
  disabled?: boolean;
}

function generateKey(label: string): string {
  // Simple slug: lowercase, replace spaces/special chars with underscore
  return label
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fa5]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '')
    || `dim_${Date.now()}`;
}

export function WeightSliders({ dimensions, weights, onChange, onDimensionsChange, disabled }: WeightSlidersProps) {
  const [newDimLabel, setNewDimLabel] = useState('');
  const totalWeight = dimensions.reduce((sum, d) => sum + (weights[d.key] ?? 0), 0);

  function handleWeightChange(key: string, value: number) {
    onChange({ ...weights, [key]: value });
  }

  function handleAddDimension() {
    const label = newDimLabel.trim();
    if (!label || !onDimensionsChange) return;
    const key = generateKey(label);
    // Avoid duplicate keys
    if (dimensions.some(d => d.key === key)) return;
    onDimensionsChange([...dimensions, { key, label }]);
    onChange({ ...weights, [key]: 10 });
    setNewDimLabel('');
  }

  function handleDeleteDimension(key: string) {
    if (!onDimensionsChange) return;
    onDimensionsChange(dimensions.filter(d => d.key !== key));
    const newWeights = { ...weights };
    delete newWeights[key];
    onChange(newWeights);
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
        {dimensions.map((dim) => (
          <div key={dim.key} className="space-y-1">
            <div className="flex items-center justify-between">
              <Label className="text-xs">{dim.label}</Label>
              <div className="flex items-center gap-1">
                <span className="text-xs font-mono text-gray-500 w-8 text-right">
                  {weights[dim.key] ?? 0}
                </span>
                {onDimensionsChange && (
                  <button
                    type="button"
                    onClick={() => handleDeleteDimension(dim.key)}
                    className="text-gray-300 hover:text-red-500 transition-colors ml-1"
                    disabled={disabled}
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                )}
              </div>
            </div>
            <Slider
              value={[weights[dim.key] ?? 0]}
              onValueChange={([v]) => handleWeightChange(dim.key, v)}
              min={0}
              max={50}
              step={1}
              disabled={disabled}
              className="cursor-pointer"
            />
          </div>
        ))}

        {onDimensionsChange && (
          <div className="flex items-center gap-2 pt-2 border-t">
            <Input
              placeholder="新维度名称"
              value={newDimLabel}
              onChange={(e) => setNewDimLabel(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleAddDimension()}
              className="h-8 text-xs"
              disabled={disabled}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleAddDimension}
              disabled={disabled || !newDimLabel.trim()}
              className="h-8 px-2"
            >
              <Plus className="h-3 w-3" />
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
