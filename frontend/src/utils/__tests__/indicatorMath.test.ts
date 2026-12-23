import { describe, expect, it } from 'vitest';
import { calcAchievement, formatDuration, formatValue, indicatorPeriodRecords } from '../indicatorMath';
import type { Indicator } from '../../types/results';

describe('indicatorMath', () => {
  it('calculates higher-is-better achievement', () => {
    expect(calcAchievement({ direction: 'higher', actual: 90, target: 85 })).toBeCloseTo(105.88, 1);
    expect(calcAchievement({ direction: 'higher', actual: 42.5, target: 85 })).toBeCloseTo(50, 1);
  });

  it('calculates lower-is-better achievement including zero target', () => {
    expect(calcAchievement({ direction: 'lower', actual: 2, target: 3 })).toBeCloseTo(150, 1);
    expect(calcAchievement({ direction: 'lower', actual: 0, target: 0 })).toBe(100);
    expect(calcAchievement({ direction: 'lower', actual: 1, target: 0 })).toBe(0);
  });

  it('returns null for qualitative or missing values', () => {
    expect(calcAchievement({ direction: 'qualitative', actual: 'Ótimo', target: null })).toBeNull();
    expect(calcAchievement({ direction: 'higher', actual: null, target: 90 })).toBeNull();
  });

  it('formats durations and currency/percent values', () => {
    expect(formatDuration(402)).toBe('06m 42s');
    expect(formatValue(92.6, '%')).toBe('92,6%');
    expect(formatValue(48, 'horas')).toBe('48 horas');
  });

  it('filters monthly history records by year and date range', () => {
    const sample: Indicator = {
      id: 1,
      department: 'Cadastro',
      stage: null,
      name: 'Tempo médio',
      unit: 'horas',
      target: 24,
      targetLabel: '24 horas',
      direction: 'lower',
      description: '',
      actual: 21,
      origin: 'padrao',
      historyByYear: {
        '2026': [22, 21, null, null, null, null, null, null, null, null, 20, 21],
      },
      actionPlans: [],
    };
    expect(indicatorPeriodRecords(sample, '2026', '', '')).toHaveLength(4);
    expect(indicatorPeriodRecords(sample, '2026', '2026-11-01', '2026-12-31')).toHaveLength(2);
  });
});
