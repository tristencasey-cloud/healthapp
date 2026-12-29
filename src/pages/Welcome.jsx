import { DietIcon, FitnessIcon, ProgressIcon } from '../components/icons';

const CHOICES = [
  {
    focus: 'both',
    title: 'Diet and fitness',
    text: 'Food, lifts, cardio and body weight in one place',
    Icon: ProgressIcon,
  },
  {
    focus: 'fitness',
    title: 'Just fitness',
    text: 'Lifts, cardio, PRs and which muscles you train',
    Icon: FitnessIcon,
  },
  {
    focus: 'diet',
    title: 'Just diet',
    text: 'Calories, macros, water and body weight',
    Icon: DietIcon,
  },
];

// Shown once, on a brand new install
export default function Welcome({ onPick }) {
  return (
    <div className="page welcome-page">
      <h1 className="page-title">What do you want to track?</h1>
      <p className="page-subtitle">You can change this in Settings any time.</p>
      {CHOICES.map(({ focus, title, text, Icon }, i) => (
        <button
          key={focus}
          className="card welcome-choice"
          style={{ '--i': i }}
          onClick={() => onPick(focus)}
        >
          <span className="welcome-icon">
            <Icon size={26} />
          </span>
          <span className="welcome-text">
            <span className="welcome-title">{title}</span>
            <span className="welcome-hint">{text}</span>
          </span>
        </button>
      ))}
    </div>
  );
}
