export type AssessmentStatus = 'empty' | 'analyzed';

export type StrengthCategory = 'very_weak' | 'weak' | 'fair' | 'strong';

export type PatternType =
  | 'dictionary'
  | 'keyboard_walk'
  | 'repetition'
  | 'sequence'
  | 'date_suffix'
  | 'leetspeak'
  | 'short_length';

export type PatternSeverity = 'high' | 'medium' | 'low';

export interface DetectedPattern {
  id: string;
  type: PatternType;
  label: string;
  explanation: string;
  matchedTextLength?: number;
  severity: PatternSeverity;
}

export type BreachStatus =
  | 'not_checked'
  | 'checking'
  | 'found'
  | 'not_found'
  | 'offline'
  | 'unavailable';

export interface BreachCheckResult {
  status: BreachStatus;
  count?: number;
  message: string;
  checkedAt?: string;
  prefix?: string;
  bucketSize?: number;
  latencyMs?: number;
  paddingEnabled?: boolean;
}

export interface PasswordAssessmentResult {
  status: AssessmentStatus;
  category: StrengthCategory;
  guesses: number;
  guessesLog10: number;
  charsetEntropyBits: number;
  crackTimeDisplay: string;
  patterns: DetectedPattern[];
  reasons: string[];
  suggestions: string[];
  breach: BreachCheckResult;
  analysisTimeMs: number;
}
