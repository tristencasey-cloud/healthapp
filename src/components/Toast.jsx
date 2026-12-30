import { useEffect, useState } from 'react';

let listeners = [];

// action is an optional button: { label, onClick }
export function showToast(message, type = 'success', action = null) {
  const id = Date.now() + Math.random();
  listeners.forEach((listener) =>
    listener({
      id: id,
      message,
      type,
      action,
    })
  );
}

// Takes something out and offers it back for a few seconds
export const showUndo = (message, onUndo) =>
  showToast(message, 'info', { label: 'Undo', onClick: onUndo });

// For when the screen an undo belongs to is gone
let dropUndo = () => {};
export const clearUndo = () => dropUndo();

function subscribeToast(listener) {
  listeners.push(listener);
  return () => {
    listeners = listeners.filter((fn) => fn !== listener);
  };
}

export function ToastContainer() {
  const [toasts, setToasts] = useState([]);

  useEffect(() => {
    dropUndo = () => setToasts((prev) => prev.filter((item) => !item.action));
  }, []);

  useEffect(
    () =>
      subscribeToast((toast) => {
        setToasts((prev) => [...prev, toast]);
        setTimeout(
          () => {
            setToasts((prev) => prev.filter((item) => item.id !== toast.id));
          },
          toast.action ? 5000 : 1800
        );
      }),
    []
  );
  return toasts.length ? (
    <div className="toast-container">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`toast toast-${toast.type}${toast.action ? ' has-action' : ''}`}
        >
          {toast.message}
          {toast.action && (
            <button
              onClick={() => {
                setToasts((prev) => prev.filter((item) => item.id !== toast.id));
                toast.action.onClick();
              }}
            >
              {toast.action.label}
            </button>
          )}
        </div>
      ))}
    </div>
  ) : null;
}
