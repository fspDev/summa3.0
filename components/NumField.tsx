import React, { useEffect, useRef, useState } from 'react';

interface NumFieldProps {
  value: number;
  onCommit: (v: number) => void;
  style?: React.CSSProperties;
  className?: string;
}

/**
 * Campo numérico que deja escribir libremente ("4.", "", "4,5") y guarda recién
 * al salir del campo o con Enter. Acepta coma o punto decimal.
 */
export const NumField: React.FC<NumFieldProps> = ({ value, onCommit, style, className }) => {
  const [text, setText] = useState(String(value));
  const [editing, setEditing] = useState(false);
  const cancelled = useRef(false);

  useEffect(() => { if (!editing) setText(String(value)); }, [value, editing]);

  const commit = () => {
    setEditing(false);
    if (cancelled.current) { cancelled.current = false; setText(String(value)); return; }
    const v = parseFloat(text.replace(',', '.'));
    if (!Number.isFinite(v)) { setText(String(value)); return; }
    if (v !== value) onCommit(v);
  };

  return (
    <input
      type="text" inputMode="decimal" value={text}
      onFocus={e => { setEditing(true); e.currentTarget.select(); }}
      onChange={e => setText(e.target.value)}
      onBlur={commit}
      onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') { cancelled.current = true; e.currentTarget.blur(); } }}
      className={className} style={style}
    />
  );
};
