// The frame every card shares. action is an optional bit on the right of the title.
export default function Card({ title, action, className = '', children, ...props }) {
  return (
    <section className={`card ${className}`} {...props}>
      {(title || action) && (
        <div className="card-header-row">
          <h2 className="card-label">{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}
