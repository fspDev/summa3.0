import React, { useState } from 'react';
import { Calculator, Plus, Trash2, X } from 'lucide-react';
import { minutesBetween, roundToHalfHour, formatHM } from '../timeUtils';

const S = {
  bg: '#0C0C0E', surface: '#141416', s2: '#1C1C20', border: '#26262C', border2: '#1E1E24',
  text: '#E4E4E8', text2: '#72727A', text3: '#3E3E46', accent: '#5BA8AD', red: '#F87171',
} as const;

const timeInput: React.CSSProperties = {
  background: S.s2, border: `1px solid ${S.border}`, borderRadius: 6,
  color: S.text, padding: '8px 10px', fontSize: 14, minWidth: 0, width: '100%',
};

type Tramo = { id: number; start: string; end: string };
let nextId = 1;
const newTramo = (): Tramo => ({ id: nextId++, start: '', end: '' });

interface HoursCalculatorProps { isOpen: boolean; onClose: () => void }

/** Calculadora de horas: tramos entrada → salida, total real y redondeado a media hora */
export const HoursCalculator: React.FC<HoursCalculatorProps> = ({ isOpen, onClose }) => {
  const [tramos, setTramos] = useState<Tramo[]>(() => [newTramo()]);
  if (!isOpen) return null;

  const set = (id: number, patch: Partial<Tramo>) => setTramos(ts => ts.map(t => t.id === id ? { ...t, ...patch } : t));
  const rows = tramos.map(t => { const raw = minutesBetween(t.start, t.end); return { ...t, raw, rounded: roundToHalfHour(raw) }; });
  const totalRaw = rows.reduce((s, r) => s + r.raw, 0);
  const totalRounded = rows.reduce((s, r) => s + r.rounded, 0);

  return (
    <div className="fixed inset-0 z-50 flex sm:items-center justify-center sm:p-4" style={{ background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(6px)' }}
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="card w-full sm:max-w-md flex flex-col" style={{ maxHeight: '100dvh', borderRadius: 10 }}>
        <div className="flex items-center justify-between px-5 py-3" style={{ borderBottom: `1px solid ${S.border}` }}>
          <div className="flex items-center gap-2">
            <Calculator size={15} style={{ color: S.accent }} />
            <span className="text-sm font-semibold" style={{ color: S.text }}>Calculadora de horas</span>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-md" style={{ color: S.text3, border: `1px solid ${S.border}` }}><X size={14} /></button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2">
          <div className="grid gap-2 text-[10px] font-semibold uppercase tracking-wider px-1" style={{ gridTemplateColumns: '1fr 1fr 72px 28px', color: S.text3 }}>
            <span>Entrada</span><span>Salida</span><span className="text-right">Tiempo</span><span />
          </div>
          {rows.map(r => (
            <div key={r.id} className="grid gap-2 items-center" style={{ gridTemplateColumns: '1fr 1fr 72px 28px' }}>
              <input type="time" value={r.start} onChange={e => set(r.id, { start: e.target.value })} style={timeInput} />
              <input type="time" value={r.end} onChange={e => set(r.id, { end: e.target.value })} style={timeInput} />
              <div className="text-right font-mono leading-tight">
                <div className="text-sm font-semibold" style={{ color: r.raw ? S.text : S.text3 }}>{formatHM(r.raw)}</div>
                {r.raw > 0 && <div className="text-[10px]" style={{ color: S.accent }}>{r.rounded / 60} hs</div>}
              </div>
              <button onClick={() => setTramos(ts => ts.length > 1 ? ts.filter(t => t.id !== r.id) : [newTramo()])}
                className="p-1 flex justify-center" style={{ color: S.text3 }} title="Quitar tramo">
                <Trash2 size={14} />
              </button>
            </div>
          ))}
          <button onClick={() => setTramos(ts => [...ts, newTramo()])}
            className="w-full flex items-center justify-center gap-1.5 py-2 rounded-md text-xs font-semibold"
            style={{ color: S.text2, border: `1px dashed ${S.border}` }}>
            <Plus size={13} /> Agregar tramo
          </button>
        </div>

        <div className="px-5 py-4 grid grid-cols-2 gap-3" style={{ borderTop: `1px solid ${S.border}`, background: S.s2 }}>
          <div>
            <p className="text-[10px] uppercase tracking-wider" style={{ color: S.text3 }}>Tiempo real</p>
            <p className="text-xl font-bold font-mono" style={{ color: S.text }}>{formatHM(totalRaw)}</p>
            <p className="text-xs font-mono" style={{ color: S.text2 }}>{(totalRaw / 60).toFixed(2)} hs</p>
          </div>
          <div className="text-right">
            <p className="text-[10px] uppercase tracking-wider" style={{ color: S.text3 }}>Redondeado</p>
            <p className="text-xl font-bold font-mono" style={{ color: S.accent }}>{totalRounded / 60} hs</p>
            <p className="text-xs" style={{ color: S.text2 }}>a la media hora</p>
          </div>
        </div>
      </div>
    </div>
  );
};
