import React, { useEffect, useState } from 'react';
import { LogIn, LogOut, Timer, X } from 'lucide-react';
import { ActiveClock } from '../types';
import { formatCurrency } from '../constants';
import { VIATICO_MINUTES, roundToHalfHour, formatHM, hhmm } from '../timeUtils';

const S = {
  surface: '#141416', s2: '#1C1C20', border: '#26262C',
  text: '#E4E4E8', text2: '#72727A', text3: '#3E3E46',
  accent: '#5BA8AD', green: '#3ECF6E', red: '#F87171',
} as const;

const CODES = ['TALLER', 'HOME', 'OTRO'] as const;

interface ClockCardProps {
  clock: ActiveClock | null;
  /** Tarifa por hora de Control X para el día de la entrada */
  rate: number;
  /** Ese día ya tiene los viáticos sumados en otra tarea */
  hasViatico: boolean;
  onIn: (code: string) => void;
  onOut: () => void;
  onCancel: () => void;
  onAdjustStart: (time: string) => void;
}

export const ClockCard: React.FC<ClockCardProps> = ({ clock, rate, hasViatico, onIn, onOut, onCancel, onAdjustStart }) => {
  const [code, setCode] = useState<string>('TALLER');
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!clock) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [clock]);

  if (!clock) {
    return (
      <div className="card flex flex-wrap items-center gap-3 px-4 py-3">
        <div className="flex items-center gap-2 mr-auto">
          <Timer size={14} style={{ color: S.text3 }} />
          <span className="text-xs font-semibold" style={{ color: S.text2 }}>Fichaje Control X</span>
        </div>
        <select value={code} onChange={e => setCode(e.target.value)}
          style={{ background: S.s2, border: `1px solid ${S.border}`, borderRadius: 6, color: S.text, padding: '8px 10px', fontSize: 12, fontWeight: 600 }}>
          {CODES.map(c => <option key={c} value={c}>{c}</option>)}
        </select>
        <button onClick={() => onIn(code)}
          className="flex items-center gap-2 px-4 py-2 rounded-md text-sm font-semibold"
          style={{ background: S.accent, color: '#0C0C0E' }}>
          <LogIn size={15} strokeWidth={2.5} /> Marcar entrada
        </button>
      </div>
    );
  }

  const start = new Date(clock.start);
  const elapsedSec = Math.max(0, Math.floor((now - start.getTime()) / 1000));
  const rawMin = Math.floor(elapsedSec / 60);
  const roundedMin = roundToHalfHour(rawMin);
  const viaticoMin = !hasViatico && roundedMin > 0 ? VIATICO_MINUTES : 0;
  const estimate = ((roundedMin + viaticoMin) / 60) * rate;
  const hms = `${formatHM(rawMin)}:${String(elapsedSec % 60).padStart(2, '0')}`;
  const sameDay = start.toDateString() === new Date(now).toDateString();

  return (
    <div className="card px-4 py-3" style={{ borderColor: 'rgba(91,168,173,0.45)' }}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <div className="flex flex-col mr-auto">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full animate-pulse" style={{ background: S.green }} />
            <span className="text-xs font-semibold" style={{ color: S.text2 }}>{clock.code} · entrada</span>
            <input type="time" value={hhmm(start)} onChange={e => onAdjustStart(e.target.value)}
              title="Corregir la hora de entrada"
              style={{ background: S.s2, border: `1px solid ${S.border}`, borderRadius: 6, color: S.text, padding: '2px 6px', fontSize: 11 }} />
            {!sameDay && <span className="text-[10px]" style={{ color: S.red }}>{start.toLocaleDateString('es-AR')}</span>}
          </div>
          <span className="text-2xl font-bold font-mono mt-1" style={{ color: S.text }}>{hms}</span>
          <span className="text-xs font-mono" style={{ color: S.text2 }}>
            = <span style={{ color: S.accent }}>{(roundedMin + viaticoMin) / 60} hs</span>
            {' · '}{formatCurrency(estimate)}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={onCancel} title="Descartar entrada"
            className="p-2 rounded-md" style={{ color: S.text3, border: `1px solid ${S.border}` }}>
            <X size={15} />
          </button>
          <button onClick={onOut}
            className="flex items-center gap-2 px-4 py-2 rounded-md text-sm font-semibold"
            style={{ background: 'rgba(248,113,113,0.14)', color: S.red, border: '1px solid rgba(248,113,113,0.35)' }}>
            <LogOut size={15} strokeWidth={2.5} /> Marcar salida
          </button>
        </div>
      </div>
    </div>
  );
};
