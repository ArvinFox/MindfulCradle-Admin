/**
 * Unit tests for ScoreCard component and helper functions
 */
import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ScoreCard, getDASS21Color, getMAASColor, interpolateColor } from '../../components/ScoreCard';

// ─────────────────────────────────────────────────────────────────────────────
describe('ScoreCard component', () => {
  it('renders title and score', () => {
    render(<ScoreCard title="Depression" score={12} backgroundColor="#49AF3F" />);
    expect(screen.getByText('Depression')).toBeInTheDocument();
    expect(screen.getByText('12')).toBeInTheDocument();
  });

  it('renders classification when provided', () => {
    render(
      <ScoreCard
        title="Anxiety"
        score={8}
        classification="Mild"
        backgroundColor="#EBCB4B"
      />
    );
    expect(screen.getByText('Mild')).toBeInTheDocument();
  });

  it('does not render classification when not provided', () => {
    const { container } = render(
      <ScoreCard title="Stress" score={10} backgroundColor="#FFA500" />
    );
    // There should only be 2 text elements: title and score
    expect(screen.queryByText(/classification/i)).not.toBeInTheDocument();
  });

  it('renders in column layout by default', () => {
    const { container } = render(<ScoreCard title="T" score={1} backgroundColor="#000" />);
    expect(container.querySelector('.flex-col')).toBeTruthy();
  });

  it('renders in row layout when isColumn=false', () => {
    const { container } = render(
      <ScoreCard title="T" score={1} backgroundColor="#000" isColumn={false} />
    );
    expect(container.querySelector('.justify-between')).toBeTruthy();
  });
});

// ─────────────────────────────────────────────────────────────────────────────
describe('getDASS21Color — depression', () => {
  it('returns normal green for score <= 9', () => {
    expect(getDASS21Color('depression', 0)).toBe('#49AF3F');
    expect(getDASS21Color('depression', 9)).toBe('#49AF3F');
  });

  it('returns mild yellow for score 10-13', () => {
    expect(getDASS21Color('depression', 10)).toBe('#EBCB4B');
    expect(getDASS21Color('depression', 13)).toBe('#EBCB4B');
  });

  it('returns moderate orange for score 14-20', () => {
    expect(getDASS21Color('depression', 14)).toBe('#FFA500');
    expect(getDASS21Color('depression', 20)).toBe('#FFA500');
  });

  it('returns severe red for score 21-27', () => {
    expect(getDASS21Color('depression', 21)).toBe('#E76565');
    expect(getDASS21Color('depression', 27)).toBe('#E76565');
  });

  it('returns extremely severe dark red for score >= 28', () => {
    expect(getDASS21Color('depression', 28)).toBe('#C73030');
    expect(getDASS21Color('depression', 42)).toBe('#C73030');
  });
});

describe('getDASS21Color — anxiety', () => {
  it('returns normal green for score <= 7', () => {
    expect(getDASS21Color('anxiety', 7)).toBe('#49AF3F');
  });

  it('returns extremely severe dark red for score >= 20', () => {
    expect(getDASS21Color('anxiety', 20)).toBe('#C73030');
  });
});

describe('getDASS21Color — stress', () => {
  it('returns normal green for score <= 14', () => {
    expect(getDASS21Color('stress', 14)).toBe('#49AF3F');
  });

  it('returns extremely severe dark red for score >= 34', () => {
    expect(getDASS21Color('stress', 34)).toBe('#C73030');
  });

  it('returns fallback gray for unknown subscale', () => {
    expect(getDASS21Color('unknown' as any, 10)).toBe('#B9B9B9');
  });
});

// ─────────────────────────────────────────────────────────────────────────────
describe('getMAASColor', () => {
  it('returns a colour string', () => {
    const result = getMAASColor(3.5);
    expect(result).toMatch(/^rgb\(/);
  });

  it('clamps t to 0 for score <= 1', () => {
    const low = getMAASColor(0);
    const atOne = getMAASColor(1);
    expect(low).toBe(atOne); // both clamped to t=0 (min color)
  });

  it('clamps t to 1 for score >= 6', () => {
    const high = getMAASColor(6);
    const atMax = getMAASColor(10);
    expect(high).toBe(atMax); // both clamped to t=1 (max color)
  });
});

// ─────────────────────────────────────────────────────────────────────────────
describe('interpolateColor', () => {
  it('returns the min color when t=0', () => {
    expect(interpolateColor('#000000', '#ffffff', 0)).toBe('rgb(0, 0, 0)');
  });

  it('returns the max color when t=1', () => {
    expect(interpolateColor('#000000', '#ffffff', 1)).toBe('rgb(255, 255, 255)');
  });

  it('returns midpoint colour when t=0.5', () => {
    expect(interpolateColor('#000000', '#ffffff', 0.5)).toBe('rgb(128, 128, 128)');
  });
});
