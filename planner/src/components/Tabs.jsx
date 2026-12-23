import { useRef } from "react";

/**
 * Accessible tabs: arrow keys move between tabs, Home and End jump to the ends.
 * Only the active panel is rendered.
 */
export default function Tabs({ tabs, active, onChange, label }) {
  const refs = useRef([]);
  const index = Math.max(
    0,
    tabs.findIndex((t) => t.id === active),
  );

  const focusTab = (i) => {
    const next = (i + tabs.length) % tabs.length;
    onChange(tabs[next].id);
    refs.current[next]?.focus();
  };

  const onKeyDown = (e) => {
    if (e.key === "ArrowRight") focusTab(index + 1);
    else if (e.key === "ArrowLeft") focusTab(index - 1);
    else if (e.key === "Home") focusTab(0);
    else if (e.key === "End") focusTab(tabs.length - 1);
    else return;
    e.preventDefault();
  };

  const current = tabs[index];

  return (
    <div className="tabs">
      <div className="tablist" role="tablist" aria-label={label} onKeyDown={onKeyDown}>
        {tabs.map((t, i) => (
          <button
            key={t.id}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="tab"
            id={`tab-${t.id}`}
            aria-selected={i === index}
            aria-controls={`panel-${t.id}`}
            tabIndex={i === index ? 0 : -1}
            className={i === index ? "tab is-active" : "tab"}
            onClick={() => onChange(t.id)}
          >
            {t.label}
            {t.badge && <span className={`tab-badge ${t.badgeTone ?? ""}`}>{t.badge}</span>}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`panel-${current.id}`} aria-labelledby={`tab-${current.id}`}>
        {current.content}
      </div>
    </div>
  );
}
