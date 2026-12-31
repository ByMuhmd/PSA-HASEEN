import type {
  MlPredictionResult,
  StrengthCategory,
} from '../types/assessment';

/**
 * Length ceiling for every strength verdict, local or ML.
 *
 * The ML model scores how random a password *looks*, so a short
 * random-looking string (e.g. 3 characters) could come back "strong".
 * Length is a hard floor on top of that: no verdict may exceed what
 * the length alone can support, whatever the model or zxcvbn says.
 *
 * - < 8 characters:  at most very_weak (score capped at 20)
 * - 8-9 characters:  at most weak      (score capped at 40)
 * - 10-11 characters: at most fair     (score capped at 70)
 * - 12+ characters:  strong is allowed
 */
export const MIN_LENGTH_FOR_STRONG = 12;

const CATEGORY_ORDER: StrengthCategory[] = [
  'very_weak',
  'weak',
  'fair',
  'strong',
];

type MlLabel = MlPredictionResult['strength_label'];

const ML_LABEL_ORDER: MlLabel[] = ['very_weak', 'weak', 'medium', 'strong'];

interface LengthCeiling {
  category: StrengthCategory;
  mlLabel: MlLabel;
  maxScore: number;
}

export function lengthCeiling(passwordLength: number): LengthCeiling {
  if (passwordLength < 8) {
    return { category: 'very_weak', mlLabel: 'very_weak', maxScore: 20 };
  }
  if (passwordLength < 10) {
    return { category: 'weak', mlLabel: 'weak', maxScore: 40 };
  }
  if (passwordLength < MIN_LENGTH_FOR_STRONG) {
    return { category: 'fair', mlLabel: 'medium', maxScore: 70 };
  }
  return { category: 'strong', mlLabel: 'strong', maxScore: 100 };
}

export function capCategoryByLength(
  category: StrengthCategory,
  passwordLength: number,
): StrengthCategory {
  const ceiling = lengthCeiling(passwordLength).category;
  return CATEGORY_ORDER.indexOf(category) <= CATEGORY_ORDER.indexOf(ceiling)
    ? category
    : ceiling;
}

function capMlLabel(label: MlLabel, ceiling: MlLabel): MlLabel {
  return ML_LABEL_ORDER.indexOf(label) <= ML_LABEL_ORDER.indexOf(ceiling)
    ? label
    : ceiling;
}

export function capMlPredictionByLength(
  prediction: MlPredictionResult,
  passwordLength: number,
): MlPredictionResult {
  const ceiling = lengthCeiling(passwordLength);
  return {
    ...prediction,
    strength_label: capMlLabel(prediction.strength_label, ceiling.mlLabel),
    ml_predicted_label: capMlLabel(
      prediction.ml_predicted_label,
      ceiling.mlLabel,
    ),
    strength_score: Math.min(prediction.strength_score, ceiling.maxScore),
  };
}
