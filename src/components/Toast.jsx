import { useEffect, useState } from 'react';

let listeners = [];

export function showToast(message, type = 'success') {
  const id = Date.now() + Math.random();
  listeners.forEach((listener) =>
    listener({
      id: id,
      message,
      type,
    })
  );
}

function subscribeToast(listener) {
  listeners.push(listener);
  return () => {
    listeners = listeners.filter((fn) => fn !== listener);
  };
}

export function ToastContainer() {
  const [toasts, setToasts] = useState([]);

  useEffect(
    () =>
      subscribeToast((toast) => {
        setToasts((prev) => [...prev, toast]);
        setTimeout(() => {
          setToasts((prev) => prev.filter((item) => item.id !== toast.id));
        }, 1800);
      }),
    []
  );
  return toasts.length ? (
    <div className="toast-container">
      {toasts.map((toast) => (
        <div key={toast.id} className={`toast toast-${toast.type}`}>
          {toast.message}
        </div>
      ))}
    </div>
  ) : null;
}
