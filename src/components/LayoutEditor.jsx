import { useState } from 'react';
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useSettings } from '../settings';
import { availableCards } from '../utils/features';
import { resolveLayout, saveableLayout } from '../utils/layout';
import { ChevronIcon, GripIcon } from './icons';
import { showToast } from './Toast';

const upAndDownOnly = ({ transform }) => ({ ...transform, x: 0 });

function Row({ card, size, first, last, onMove, onResize, onRemove }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, ...drag } =
    useSortable({ id: card.id });
  return (
    <li
      ref={setNodeRef}
      className={`layout-row${drag.isDragging ? ' dragging' : ''}`}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      data-row={card.id}
    >
      <button
        ref={setActivatorNodeRef}
        className="layout-grip"
        {...attributes}
        {...listeners}
        aria-label={`Drag ${card.title}`}
      >
        <GripIcon size={20} />
      </button>
      <span className="layout-title">{card.title}</span>
      <button
        className={`layout-size${card.fullOnly ? ' locked' : ''}`}
        onClick={onResize}
        aria-label={`${card.title} is ${size} width`}
      >
        <span className={`size-icon ${size}`} />
        {size === 'half' ? 'Half' : 'Full'}
      </button>
      <span className="layout-arrows">
        <button onClick={() => onMove(-1)} disabled={first} aria-label={`Move ${card.title} up`}>
          <ChevronIcon size={18} />
        </button>
        <button onClick={() => onMove(1)} disabled={last} aria-label={`Move ${card.title} down`}>
          <ChevronIcon size={18} className="down" />
        </button>
      </span>
      <button className="btn-delete" onClick={onRemove} aria-label={`Remove ${card.title}`}>
        ×
      </button>
    </li>
  );
}

// Reorder, resize, add and remove a page's cards. Every change saves right away.
export default function LayoutEditor({ page, cards }) {
  const { settings, updateSettings } = useSettings();
  const [confirmReset, setConfirmReset] = useState(false);
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const available = availableCards(cards, settings);
  const saved = settings.layouts[page];
  const { shown, hidden } = resolveLayout(saved, available);
  const ids = shown.map(({ card }) => card.id);

  function save(next) {
    setConfirmReset(false);
    const entries = next.map(({ card, size }) => ({ id: card.id, size }));
    updateSettings({
      layouts: { ...settings.layouts, [page]: saveableLayout(saved, cards, available, entries) },
    });
  }

  function handleDragEnd({ active, over }) {
    if (over && active.id !== over.id) {
      save(arrayMove(shown, ids.indexOf(active.id), ids.indexOf(over.id)));
    }
  }

  function resize({ card, size }) {
    if (card.fullOnly) {
      showToast(`${card.title} needs the full width`);
      return;
    }
    const flipped = size === 'half' ? 'full' : 'half';
    save(shown.map((entry) => (entry.card === card ? { card, size: flipped } : entry)));
  }

  function reset() {
    if (!confirmReset) {
      setConfirmReset(true);
      return;
    }
    const layouts = { ...settings.layouts };
    delete layouts[page];
    updateSettings({ layouts });
    setConfirmReset(false);
  }

  return (
    <div className="layout-editor" data-no-swipe>
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        modifiers={[upAndDownOnly]}
        onDragEnd={handleDragEnd}
      >
        <SortableContext items={ids} strategy={verticalListSortingStrategy}>
          <ul className="layout-list">
            {shown.map((entry, i) => (
              <Row
                key={entry.card.id}
                card={entry.card}
                size={entry.size}
                first={i === 0}
                last={i === shown.length - 1}
                onMove={(step) => save(arrayMove(shown, i, i + step))}
                onResize={() => resize(entry)}
                onRemove={() => save(shown.filter((other) => other !== entry))}
              />
            ))}
          </ul>
        </SortableContext>
      </DndContext>
      {shown.length === 0 && (
        <p className="card-footnote">No cards on this page. Add some below.</p>
      )}
      {hidden.length > 0 && (
        <section className="layout-add">
          <h2 className="card-label">Add cards</h2>
          {hidden.map((card) => (
            <button
              key={card.id}
              className="layout-add-row"
              data-add={card.id}
              onClick={() => save([...shown, { card, size: card.size || 'full' }])}
            >
              <span>
                <span className="layout-title">{card.title}</span>
                {card.about && <span className="layout-about">{card.about}</span>}
              </span>
              <span className="layout-plus">+</span>
            </button>
          ))}
        </section>
      )}
      {saved && (
        <button className="btn-secondary layout-reset" onClick={reset}>
          {confirmReset ? 'Tap again to reset' : 'Reset layout'}
        </button>
      )}
    </div>
  );
}
