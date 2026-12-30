import { getAllBodyStats } from '../db';
import { getGoals, getProfile, saveGoals } from '../storage';
import { weighIns, weightTrend } from './energy';
import { calculateAutoGoals } from './tdee';

// The profile with what you weigh now in place of the starting weight. It uses the
// trend to the nearest pound, so goals don't jump around with every weigh-in.
export function currentProfile(profile, bodyStats) {
  const trend = weightTrend(weighIns(bodyStats));
  return trend.length > 0
    ? { ...profile, weight: Math.round(trend[trend.length - 1].value) }
    : profile;
}

// The goals auto mode would pick, or the same ones if the profile isn't filled in
export function withAutoGoals(profile, goals, bodyStats) {
  const auto = calculateAutoGoals(currentProfile(profile, bodyStats), goals.weightGoal);
  return auto ? { ...goals, ...auto } : goals;
}

// Call after a weigh-in changes, so auto goals keep up. Returns every body stat.
export async function refreshAutoGoals() {
  const bodyStats = await getAllBodyStats();
  const goals = getGoals();
  if (goals.mode === 'auto') saveGoals(withAutoGoals(getProfile(), goals, bodyStats));
  return bodyStats;
}
