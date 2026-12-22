import { useId, useRef, useState } from "react";

/**
 * A term with a dotted underline that shows a short definition on hover, focus or tap.
 * The definition opens towards whichever side of the screen has more room.
 */
export default function Term({ children, def }) {
  const [open, setOpen] = useState(false);
  const [alignRight, setAlignRight] = useState(false);
  const ref = useRef(null);
  const id = useId();

  const place = () => {
    const rect = ref.current?.getBoundingClientRect();
    if (rect && typeof window !== "undefined") {
      setAlignRight(rect.left > window.innerWidth / 2);
    }
  };

  const classes = ["term", open ? "is-open" : "", alignRight ? "align-right" : ""]
    .filter(Boolean)
    .join(" ");

  return (
    <span className={classes} ref={ref} onMouseEnter={place}>
      <button
        type="button"
        className="term-trigger"
        aria-expanded={open}
        aria-describedby={id}
        onFocus={place}
        onClick={() => {
          place();
          setOpen((v) => !v);
        }}
        onBlur={() => setOpen(false)}
      >
        {children}
      </button>
      <span role="tooltip" id={id} className="term-tip">
        {def}
      </span>
    </span>
  );
}
