// A tab's title with the button that turns card editing on and off
export default function PageTitle({ title, subtitle, editing, onToggle }) {
  return (
    <div className="page-title-row">
      <div>
        <h1 className="page-title">{title}</h1>
        {subtitle && <p className="page-subtitle">{subtitle}</p>}
      </div>
      <button className={`edit-toggle${editing ? ' active' : ''}`} onClick={onToggle}>
        {editing ? 'Done' : 'Edit'}
      </button>
    </div>
  );
}
