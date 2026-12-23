const ACTIVITY_MULTIPLIERS = {
  sedentary: 1.2,
  lightly_active: 1.375,
  moderately_active: 1.55,
  very_active: 1.725,
};

function lbsToKg(lbs) {
  return lbs * 0.453592;
}

function feetInchesToCm(feet, inches) {
  return (feet * 12 + inches) * 2.54;
}

export function calculateTDEE(profile) {
  const { age, sex, heightFt, heightIn, weight, activityLevel } = profile;
  if (!age || !heightFt || !weight) return null;
  const weightKg = lbsToKg(weight);
  const heightCm = feetInchesToCm(heightFt, heightIn || 0);
  let bmr;
  if (sex === 'female') {
    bmr = 10 * weightKg + 6.25 * heightCm - 5 * age - 161;
  } else {
    bmr = 10 * weightKg + 6.25 * heightCm - 5 * age + 5;
  }
  const multiplier = ACTIVITY_MULTIPLIERS[activityLevel] || 1.2;
  return Math.round(bmr * multiplier);
}

export function calculateMacros(calories) {
  const protein = Math.round((calories * 0.3) / 4);
  const carbs = Math.round((calories * 0.4) / 4);
  const fat = Math.round((calories * 0.3) / 9);
  return {
    protein,
    carbs,
    fat,
  };
}
