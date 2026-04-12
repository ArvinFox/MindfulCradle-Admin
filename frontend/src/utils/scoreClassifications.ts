/**
 * Classification utilities for questionnaire scores
 * Based on scoring criteria from the mobile app (Flutter)
 */

export interface ScoreClassification {
  level: string;
  color: string;
  bgColor: string;
  description: string;
}

// DASS-21 Score Ranges and Classifications
const DASS21_DEPRESSION_RANGES = [
  { max: 9, level: 'Normal', color: 'text-green-600', bgColor: 'bg-green-50', description: 'Normal' },
  { max: 13, level: 'Mild', color: 'text-yellow-600', bgColor: 'bg-yellow-50', description: 'Mild depression' },
  { max: 20, level: 'Moderate', color: 'text-orange-600', bgColor: 'bg-orange-50', description: 'Moderate depression' },
  { max: 27, level: 'Severe', color: 'text-red-600', bgColor: 'bg-red-50', description: 'Severe depression' },
  { max: Infinity, level: 'Extremely Severe', color: 'text-red-800', bgColor: 'bg-red-100', description: 'Extremely severe depression' },
];

const DASS21_ANXIETY_RANGES = [
  { max: 7, level: 'Normal', color: 'text-green-600', bgColor: 'bg-green-50', description: 'Normal' },
  { max: 9, level: 'Mild', color: 'text-yellow-600', bgColor: 'bg-yellow-50', description: 'Mild anxiety' },
  { max: 14, level: 'Moderate', color: 'text-orange-600', bgColor: 'bg-orange-50', description: 'Moderate anxiety' },
  { max: 19, level: 'Severe', color: 'text-red-600', bgColor: 'bg-red-50', description: 'Severe anxiety' },
  { max: Infinity, level: 'Extremely Severe', color: 'text-red-800', bgColor: 'bg-red-100', description: 'Extremely severe anxiety' },
];

const DASS21_STRESS_RANGES = [
  { max: 14, level: 'Normal', color: 'text-green-600', bgColor: 'bg-green-50', description: 'Normal' },
  { max: 18, level: 'Mild', color: 'text-yellow-600', bgColor: 'bg-yellow-50', description: 'Mild stress' },
  { max: 25, level: 'Moderate', color: 'text-orange-600', bgColor: 'bg-orange-50', description: 'Moderate stress' },
  { max: 33, level: 'Severe', color: 'text-red-600', bgColor: 'bg-red-50', description: 'Severe stress' },
  { max: Infinity, level: 'Extremely Severe', color: 'text-red-800', bgColor: 'bg-red-100', description: 'Extremely severe stress' },
];

// MAAS Score Classification (0-5 scale, but normalized to average)
// Based on mobile app: score >= 4.0 = High, < 4.0 = Low
const MAAS_RANGES = [
  { max: 3.99, level: 'Low', color: 'text-orange-600', bgColor: 'bg-orange-50', description: 'Low mindfulness' },
  { max: Infinity, level: 'High', color: 'text-green-600', bgColor: 'bg-green-50', description: 'High mindfulness' },
];

// PWS-18 Score Classification (0-7 scale - subscale averages)
const PWS18_RANGES = [
  { max: 2.33, level: 'Low', color: 'text-green-600', bgColor: 'bg-green-50', description: 'Low worry severity' },
  { max: 4.66, level: 'Moderate', color: 'text-yellow-600', bgColor: 'bg-yellow-50', description: 'Moderate worry severity' },
  { max: Infinity, level: 'High', color: 'text-red-600', bgColor: 'bg-red-50', description: 'High worry severity' },
];

/**
 * Classify DASS-21 depression score
 * Score range: 0-42 (0-21 raw * 2)
 */
export function classifyDASSDepression(score: number): ScoreClassification {
  const range = DASS21_DEPRESSION_RANGES.find(r => score <= r.max);
  if (!range) return DASS21_DEPRESSION_RANGES[DASS21_DEPRESSION_RANGES.length - 1];
  return {
    level: range.level,
    color: range.color,
    bgColor: range.bgColor,
    description: range.description,
  };
}

/**
 * Classify DASS-21 anxiety score
 * Score range: 0-42 (0-14 raw * 2)
 */
export function classifyDASSAnxiety(score: number): ScoreClassification {
  const range = DASS21_ANXIETY_RANGES.find(r => score <= r.max);
  if (!range) return DASS21_ANXIETY_RANGES[DASS21_ANXIETY_RANGES.length - 1];
  return {
    level: range.level,
    color: range.color,
    bgColor: range.bgColor,
    description: range.description,
  };
}

/**
 * Classify DASS-21 stress score
 * Score range: 0-42 (0-14 raw * 2)
 */
export function classifyDASSStress(score: number): ScoreClassification {
  const range = DASS21_STRESS_RANGES.find(r => score <= r.max);
  if (!range) return DASS21_STRESS_RANGES[DASS21_STRESS_RANGES.length - 1];
  return {
    level: range.level,
    color: range.color,
    bgColor: range.bgColor,
    description: range.description,
  };
}

/**
 * Classify generic DASS-21 score (depression, anxiety, or stress)
 */
export function classifyDASSScore(scoreType: 'depression' | 'anxiety' | 'stress', score: number): ScoreClassification {
  switch (scoreType) {
    case 'depression':
      return classifyDASSDepression(score);
    case 'anxiety':
      return classifyDASSAnxiety(score);
    case 'stress':
      return classifyDASSStress(score);
  }
}

/**
 * Classify MAAS mindfulness score
 * Score range: 0-5 (average of 15 items, 1-5 scale)
 */
export function classifyMAAS(score: number): ScoreClassification {
  const range = MAAS_RANGES.find(r => score <= r.max);
  if (!range) return MAAS_RANGES[MAAS_RANGES.length - 1];
  return {
    level: range.level,
    color: range.color,
    bgColor: range.bgColor,
    description: range.description,
  };
}

/**
 * Classify PWS-18 worry severity score
 * Score range: 0-7 (average of subscale items)
 */
export function classifyPWS18(score: number): ScoreClassification {
  const range = PWS18_RANGES.find(r => score <= r.max);
  if (!range) return PWS18_RANGES[PWS18_RANGES.length - 1];
  return {
    level: range.level,
    color: range.color,
    bgColor: range.bgColor,
    description: range.description,
  };
}

/**
 * Format timestamp to readable date string
 */
export function formatDate(timestamp: any): string {
  if (!timestamp) return 'N/A';

  try {
    let date: Date;

    if (timestamp instanceof Date) {
      date = timestamp;
    } else if (timestamp && typeof timestamp === 'object' && typeof timestamp.toDate === 'function') {
      // Firebase Timestamp object
      date = timestamp.toDate();
    } else if (typeof timestamp === 'string') {
      date = new Date(timestamp);
    } else if (typeof timestamp === 'number') {
      date = new Date(timestamp);
    } else {
      return 'N/A';
    }

    // Validate the date
    if (isNaN(date.getTime())) {
      console.warn('Invalid date:', timestamp);
      return 'N/A';
    }

    return new Intl.DateTimeFormat('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  } catch (e) {
    console.error('Error formatting date:', timestamp, e);
    return 'N/A';
  }
}

/**
 * Get color for questionnaire type
 */
export function getQuestionnaireColor(type: 'dass21' | 'maas' | 'pws18'): string {
  switch (type) {
    case 'dass21':
      return 'bg-blue-50 border-blue-200';
    case 'maas':
      return 'bg-purple-50 border-purple-200';
    case 'pws18':
      return 'bg-pink-50 border-pink-200';
  }
}

/**
 * Get title for questionnaire type
 */
export function getQuestionnaireTitle(type: 'dass21' | 'maas' | 'pws18'): string {
  switch (type) {
    case 'dass21':
      return 'DASS-21';
    case 'maas':
      return 'MAAS';
    case 'pws18':
      return 'PWS-18';
  }
}
