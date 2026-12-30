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
  {
    id: 'body-map',
    title: 'Body map',
    about: 'Sets, recovery and strength by muscle',
    fullOnly: true,
    Component: BodyMapCard,
  },
  {
    id: 'strength',
    title: 'Strength',
    about: 'One-rep max for your main lifts',
    Component: StrengthCard,
  },
  {
    id: 'volume',
    title: 'Weekly volume',
    about: 'Total weight lifted per week',
    size: 'half',
    Component: VolumeCard,
  },
  {
    id: 'balance',
    title: 'Balance',
    about: 'Push, pull, legs and core',
    size: 'half',
    Component: BalanceCard,
  },
  {
    id: 'training-year',
    title: 'Training year',
    about: 'Every workout this year',
    fullOnly: true,
    Component: TrainingYearCard,
  },
  {
    id: 'records',
    title: 'PRs',
    about: 'Your latest records',
    size: 'half',
    Component: RecordsCard,
  },
  {
    id: 'cardio',
    title: 'Cardio',
    about: 'Minutes and distance per week',
    size: 'half',
    section: 'cardio',
    Component: CardioCard,
  },
  {
    id: 'fitness-trophies',
    title: 'Trophies',
    about: 'Lifting and workout milestones',
    Component: FitnessTrophies,
  },
  {
    id: 'body-weight',
    title: 'Body weight',
    about: 'Weigh-ins and trend',
    optionalIn: 'both',
    Component: BodyWeightCard,
  },
  {
    id: 'exercises',
    title: 'All exercises',
    about: 'Search and sort every lift',
    fullOnly: true,
    Component: ExercisesCard,
  },
];

const diet = [
  {
    id: 'calorie-history',
    title: 'Calories and macros',
    about: 'Each day against your goal',
    Component: CaloriesCard,
  },
  {
    id: 'weight-calories',
    title: 'Weight and calories',
    about: 'Is what you eat moving your weight?',
    Component: WeightCaloriesCard,
  },
  {
    id: 'burn',
    title: 'Your real burn',
    about: 'Calories you burn a day, from your own logs',
    size: 'half',
    noRange: true,
    Component: BurnCard,
  },
  {
    id: 'goal-days',
    title: 'Goal days',
    about: 'How often you hit your goals',
    size: 'half',
    Component: GoalDaysCard,
  },
  {
    id: 'eating-year',
    title: 'Eating year',
    about: 'Every logged day this year',
    fullOnly: true,
    Component: EatingYearCard,
  },
  {
    id: 'top-foods',
    title: 'Top foods',
    about: 'Where your calories and protein come from',
    size: 'half',
    Component: TopFoodsCard,
  },
  {
    id: 'water-history',
    title: 'Water',
    about: 'Each day against your goal',
    size: 'half',
    section: 'water',
    Component: WaterHistoryCard,
  },
  {
    id: 'diet-trophies',
    title: 'Trophies',
    about: 'Logging and goal milestones',
    Component: DietTrophies,
  },
];

// opens: tapping the half size version shows the full one on its own page
export const FITNESS_CARDS = fitness.map((card) => ({ area: 'fitness', opens: true, ...card }));
export const DIET_CARDS = diet.map((card) => ({ area: 'diet', opens: true, ...card }));
export const findCard = (id) => [...FITNESS_CARDS, ...DIET_CARDS].find((card) => card.id === id);
