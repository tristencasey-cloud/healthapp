import { BackIcon } from './icons';

export default function PageHeader({ title, onClose }) {
  return (
    <div className="page-header">
      <button className="page-back" onClick={onClose} aria-label="Back">
        <BackIcon size={22} />
      </button>
      <h1 className="page-title">{title}</h1>
    </div>
  );
}
