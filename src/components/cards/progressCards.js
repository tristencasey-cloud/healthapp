import BodyMapCard from './BodyMapCard';
import {
  BodyWeightCard,
  BurnCard,
  CaloriesCard,
  EatingYearCard,
  GoalDaysCard,
  TopFoodsCard,
  WaterHistoryCard,
  WeightCaloriesCard,
} from './dietCards';
import {
  BalanceCard,
  CardioCard,
  ExercisesCard,
  RecordsCard,
  StrengthCard,
  TrainingYearCard,
  VolumeCard,
} from './fitnessCards';
import { DietTrophies, FitnessTrophies } from './TrophiesCard';

// Every card on Progress, in the order they start out. fullOnly ones don't work
// at half width. size is what they start as.

const fitness = [
  { id: 'body-map', title: 'Body map', fullOnly: true, Component: BodyMapCard },
  { id: 'strength', title: 'Strength', Component: StrengthCard },
  { id: 'volume', title: 'Weekly volume', size: 'half', Component: VolumeCard },
  { id: 'balance', title: 'Balance', size: 'half', Component: BalanceCard },
  { id: 'training-year', title: 'Training year', fullOnly: true, Component: TrainingYearCard },
  { id: 'records', title: 'PRs', size: 'half', Component: RecordsCard },
  { id: 'cardio', title: 'Cardio', size: 'half', section: 'cardio', Component: CardioCard },
  { id: 'fitness-trophies', title: 'Trophies', Component: FitnessTrophies },
  { id: 'body-weight', title: 'Body weight', optionalIn: 'both', Component: BodyWeightCard },
  { id: 'exercises', title: 'All exercises', fullOnly: true, Component: ExercisesCard },
];

const diet = [
  { id: 'calorie-history', title: 'Calories and macros', Component: CaloriesCard },
  { id: 'weight-calories', title: 'Weight and calories', Component: WeightCaloriesCard },
  {
    id: 'burn',
    title: 'Your real burn',
    size: 'half',
    noRange: true,
    Component: BurnCard,
  },
  { id: 'goal-days', title: 'Goal days', size: 'half', Component: GoalDaysCard },
  { id: 'eating-year', title: 'Eating year', fullOnly: true, Component: EatingYearCard },
  { id: 'top-foods', title: 'Top foods', size: 'half', Component: TopFoodsCard },
  {
    id: 'water-history',
    title: 'Water',
    size: 'half',
    section: 'water',
    Component: WaterHistoryCard,
  },
  { id: 'diet-trophies', title: 'Trophies', Component: DietTrophies },
];

// opens: tapping the half size version shows the full one on its own page
export const FITNESS_CARDS = fitness.map((card) => ({ area: 'fitness', opens: true, ...card }));
export const DIET_CARDS = diet.map((card) => ({ area: 'diet', opens: true, ...card }));
export const findCard = (id) => [...FITNESS_CARDS, ...DIET_CARDS].find((card) => card.id === id);
