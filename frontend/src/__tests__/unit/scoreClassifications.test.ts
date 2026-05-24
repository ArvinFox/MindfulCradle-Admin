/**
 * Unit tests for score classification utilities (scoreClassifications.ts)
 * These are pure functions — no mocking required.
 */
import { describe, it, expect } from 'vitest';
import {
  classifyDASSDepression,
  classifyDASSAnxiety,
  classifyDASSStress,
  classifyDASSScore,
  classifyMAAS,
  classifyPWS18,
} from '../../utils/scoreClassifications';

// ─────────────────────────────────────────────────────────────────────────────
describe('classifyDASSDepression', () => {
  it('classifies score 0 as Normal', () => {
    expect(classifyDASSDepression(0).level).toBe('Normal');
  });

  it('classifies score 9 (boundary) as Normal', () => {
    expect(classifyDASSDepression(9).level).toBe('Normal');
  });

  it('classifies score 10 as Mild', () => {
    expect(classifyDASSDepression(10).level).toBe('Mild');
  });

  it('classifies score 13 (boundary) as Mild', () => {
    expect(classifyDASSDepression(13).level).toBe('Mild');
  });

  it('classifies score 14 as Moderate', () => {
    expect(classifyDASSDepression(14).level).toBe('Moderate');
  });

  it('classifies score 21 as Severe', () => {
    expect(classifyDASSDepression(21).level).toBe('Severe');
  });

  it('classifies score 28+ as Extremely Severe', () => {
    expect(classifyDASSDepression(28).level).toBe('Extremely Severe');
    expect(classifyDASSDepression(42).level).toBe('Extremely Severe');
  });

  it('returns an object with all required keys', () => {
    const result = classifyDASSDepression(5);
    expect(result).toHaveProperty('level');
    expect(result).toHaveProperty('color');
    expect(result).toHaveProperty('bgColor');
    expect(result).toHaveProperty('description');
  });
});

// ─────────────────────────────────────────────────────────────────────────────
describe('classifyDASSAnxiety', () => {
  it('classifies score 0 as Normal', () => {
    expect(classifyDASSAnxiety(0).level).toBe('Normal');
  });

  it('classifies score 7 (boundary) as Normal', () => {
    expect(classifyDASSAnxiety(7).level).toBe('Normal');
  });

  it('classifies score 8 as Mild', () => {
    expect(classifyDASSAnxiety(8).level).toBe('Mild');
  });

  it('classifies score 10 as Moderate', () => {
    expect(classifyDASSAnxiety(10).level).toBe('Moderate');
  });

  it('classifies score 15 as Severe', () => {
    expect(classifyDASSAnxiety(15).level).toBe('Severe');
  });

  it('classifies score 20+ as Extremely Severe', () => {
    expect(classifyDASSAnxiety(20).level).toBe('Extremely Severe');
  });
});

// ─────────────────────────────────────────────────────────────────────────────
describe('classifyDASSStress', () => {
  it('classifies score 14 (boundary) as Normal', () => {
    expect(classifyDASSStress(14).level).toBe('Normal');
  });

  it('classifies score 15 as Mild', () => {
    expect(classifyDASSStress(15).level).toBe('Mild');
  });

  it('classifies score 19 as Moderate', () => {
    expect(classifyDASSStress(19).level).toBe('Moderate');
  });

  it('classifies score 26 as Severe', () => {
    expect(classifyDASSStress(26).level).toBe('Severe');
  });

  it('classifies score 34+ as Extremely Severe', () => {
    expect(classifyDASSStress(34).level).toBe('Extremely Severe');
  });
});

// ─────────────────────────────────────────────────────────────────────────────
describe('classifyDASSScore (generic dispatcher)', () => {
  it('dispatches to depression classifier', () => {
    expect(classifyDASSScore('depression', 5).level).toBe('Normal');
  });

  it('dispatches to anxiety classifier', () => {
    expect(classifyDASSScore('anxiety', 20).level).toBe('Extremely Severe');
  });

  it('dispatches to stress classifier', () => {
    expect(classifyDASSScore('stress', 15).level).toBe('Mild');
  });
});

// ─────────────────────────────────────────────────────────────────────────────
describe('classifyMAAS', () => {
  it('classifies score below 4.0 as Low mindfulness', () => {
    expect(classifyMAAS(1.0).level).toBe('Low');
    expect(classifyMAAS(3.99).level).toBe('Low');
  });

  it('classifies score >= 4.0 as High mindfulness', () => {
    expect(classifyMAAS(4.0).level).toBe('High');
    expect(classifyMAAS(5.0).level).toBe('High');
  });

  it('returns correct color for Low', () => {
    expect(classifyMAAS(2.0).color).toContain('orange');
  });

  it('returns correct color for High', () => {
    expect(classifyMAAS(4.5).color).toContain('green');
  });
});

// ─────────────────────────────────────────────────────────────────────────────
describe('classifyPWS18', () => {
  it('classifies score <= 2.33 as Low', () => {
    expect(classifyPWS18(0).level).toBe('Low');
    expect(classifyPWS18(2.33).level).toBe('Low');
  });

  it('classifies score in range 2.34–4.66 as Moderate', () => {
    expect(classifyPWS18(3.5).level).toBe('Moderate');
    expect(classifyPWS18(4.66).level).toBe('Moderate');
  });

  it('classifies score > 4.66 as High', () => {
    expect(classifyPWS18(5.0).level).toBe('High');
    expect(classifyPWS18(7.0).level).toBe('High');
  });
});
