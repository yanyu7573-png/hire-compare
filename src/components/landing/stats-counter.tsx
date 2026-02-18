'use client';

import { useEffect, useRef, useState } from 'react';

interface StatItem {
  value: number;
  suffix: string;
  label: string;
}

const stats: StatItem[] = [
  { value: 5000, suffix: '+', label: '简历已处理' },
  { value: 200, suffix: '+', label: '企业用户' },
  { value: 95, suffix: '%', label: '准确率' },
  { value: 10, suffix: 'x', label: '效率提升' },
];

function useCountUp(target: number, isVisible: boolean, duration = 1500) {
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!isVisible) return;

    let start = 0;
    const startTime = performance.now();

    function step(currentTime: number) {
      const elapsed = currentTime - startTime;
      const progress = Math.min(elapsed / duration, 1);
      // Ease out cubic
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = Math.round(eased * target);

      if (current !== start) {
        setCount(current);
        start = current;
      }

      if (progress < 1) {
        requestAnimationFrame(step);
      }
    }

    requestAnimationFrame(step);
  }, [isVisible, target, duration]);

  return count;
}

function StatCounter({ item, isVisible }: { item: StatItem; isVisible: boolean }) {
  const count = useCountUp(item.value, isVisible);

  return (
    <div className="text-center">
      <div className="text-3xl md:text-4xl font-extrabold text-gray-900">
        {count.toLocaleString()}
        <span className="text-blue-500">{item.suffix}</span>
      </div>
      <p className="text-sm text-gray-500 mt-1">{item.label}</p>
    </div>
  );
}

export function StatsCounter() {
  const ref = useRef<HTMLDivElement>(null);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.3 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={ref} className="grid grid-cols-2 md:grid-cols-4 gap-8">
      {stats.map((item) => (
        <StatCounter key={item.label} item={item} isVisible={isVisible} />
      ))}
    </div>
  );
}
