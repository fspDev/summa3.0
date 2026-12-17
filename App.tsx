
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { WorkDay, AppSettings, DEFAULT_SETTINGS, PeriodState, DayTask, TaskCategory, CategoryConfig, ActiveClock } from './types';
import { MONTHS, formatCurrency } from './constants';
import { VIATICO_MINUTES, dayHasViatico, assignViatico, roundToHalfHour, formatHM, localDateStr, hhmm } from './timeUtils';
import { PeriodSelector } from './components/PeriodSelector';
import { ClockCard } from './components/ClockCard';
import { HoursCalculator } from './components/HoursCalculator';
import { NumField } from './components/NumField';
import { SettingsModal } from './components/SettingsModal';
import { SummaryPanel } from './components/SummaryPanel';
import { Login } from './components/Login';
import { auth } from './firebase';
import { onAuthStateChanged, signOut, User as FirebaseUser } from 'firebase/auth';
import {
  Settings as SettingsIcon, Loader2, LogOut, Plus, Trash2,
  Tag, Check, Clock, Search, List, LayoutGrid, Wallet,
  ChevronLeft, ChevronRight, Calculator,
} from 'lucide-react';
import { db } from './db';

const S = {
  bg:      '#0C0C0E',
  surface: '#141416',
  s2:      '#1C1C20',
  border:  '#26262C',
  border2: '#1E1E24',
  text:    '#E4E4E8',
  text2:   '#72727A',
  text3:   '#3E3E46',
  accent:  '#5BA8AD',
  green:   '#3ECF6E',
  red:     '#F87171',
} as const;

const inputStyle: React.CSSProperties = {
  background: S.s2, border: `1px solid ${S.border}`, borderRadius: 6,
  color: S.text, padding: '5px 10px', fontSize: 12,
};

const selectStyle: React.CSSProperties = {
  ...inputStyle, cursor: 'pointer', fontSize: 11, fontWeight: 600,
};

/** true en pantallas angostas (celular) */
function useIsMobile(breakpoint = 640) {
  const query = `(max-width: ${breakpoint - 1}px)`;
  const [m, setM] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const on = () => setM(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [query]);
  return m;
}

function App() {
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [entries, setEntries] = useState<Record<string, WorkDay>>({});
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [periodStates, setPeriodStates] = useState<Record<string, PeriodState>>({});
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [dayModal, setDayModal] = useState<string | null>(null);
  const [filterTerm, setFilterTerm] = useState('');
  const [filterCategory, setFilterCategory] = useState<'all' | 'Control X' | 'Franco'>('all');
  const [groupMode, setGroupMode] = useState<'none' | 'date' | 'code' | 'category'>('none');
  const [showAllPending, setShowAllPending] = useState(false);
  const [selectedTasks, setSelectedTasks] = useState<Record<string, { date: string; profit: number }>>({});
  const [newTaskCode, setNewTaskCode] = useState('TALLER');
  const [newTaskHours, setNewTaskHours] = useState('');
  const [newTaskCustomRate, setNewTaskCustomRate] = useState('');
  const [newTaskCategory, setNewTaskCategory] = useState<'Control X' | 'Franco'>('Control X');
  const [isCalcOpen, setIsCalcOpen] = useState(false);
  const isMobile = useIsMobile();
  const [clock, setClock] = useState<ActiveClock | null>(null);
  const [clockLoaded, setClockLoaded] = useState(false);
  const [dataLoaded, setDataLoaded] = useState(false);
  const shortcutHandled = useRef(false);

  const CX_CODES = ['TALLER', 'HOME', 'OTRO'] as const;

  useEffect(() => { setSelectedTasks({}); }, [selectedDate, filterTerm, filterCategory, groupMode, showAllPending]);

  useEffect(() => {
    return onAuthStateChanged(auth, u => { setUser(u); setAuthLoading(false); });
  }, []);

  useEffect(() => {
    if (!user) { setClock(null); setClockLoaded(false); return; }
    return db.watchClock(c => { setClock(c); setClockLoaded(true); });
  }, [user]);

  useEffect(() => {
    if (!user || authLoading) return;
    const load = async () => {
      const [storedEntries, storedSettings, storedPeriodStates] = await Promise.all([
        db.getAllEntries(), db.getSettings(), db.getAllPeriodStates(),
      ]);
      const cs = storedSettings ? { ...DEFAULT_SETTINGS, ...storedSettings } : DEFAULT_SETTINGS;
      setSettings(cs);
      const pe = { ...storedEntries };
      Object.keys(pe).forEach(date => {
        if (pe[date].tasks) {
          pe[date].tasks = pe[date].tasks.map(t => {
            if (!t.category) {
              const l = t.code.toLowerCase();
              return { ...t, category: (l.includes('control x') || l.includes('viatico') || l.includes('viático') ? 'Control X' : 'Franco') as TaskCategory };
            }
            return t;
          });
        }
      });
      setEntries(pe || {});
      const sm: Record<string, PeriodState> = {};
      storedPeriodStates.forEach(ps => { sm[ps.id] = ps; });
      setPeriodStates(sm);

      let latest: Record<string, WorkDay> = pe;

      if (!cs.transitionFeb26Imported) {
        const raw = [
          { code: "WKLO 108.118", mins: 75 }, { code: "WKLO 109.119", mins: 30 }, { code: "WKLO 120", mins: 20 },
          { code: "WKLO 121", mins: 5 }, { code: "WKLO 122", mins: 45 }, { code: "WKLO 123", mins: 45 },
          { code: "WKLO 124", mins: 45 }, { code: "WKLO 130", mins: 20 }, { code: "WKLO 131", mins: 6 },
          { code: "WKLO 132", mins: 16 }, { code: "WKLO 133", mins: 20 }, { code: "WKLO 134", mins: 10 },
          { code: "WKLO 140", mins: 15 }, { code: "WKLO 142", mins: 20 }, { code: "WKLO 141", mins: 60 },
          { code: "WKLO 144", mins: 25 }, { code: "WKLO 145", mins: 25 }, { code: "WKLO 149", mins: 15 },
        ];
        const days = ['2026-02-02','2026-02-03','2026-02-04','2026-02-05','2026-02-06','2026-02-09'];
        const ne = { ...(storedEntries || {}) };
        let ti = 0;
        for (let di = 0; di < days.length; di++) {
          const entry: WorkDay = { date: days[di], hours: 0, isAbsent: false, isHoliday: false, note: '', tasks: [] };
          for (let i = 0; i < 3 && ti < raw.length; i++) {
            const r = raw[ti++];
            entry.tasks.push({ id: `t-${di}-${i}`, code: `*${r.code}`, minutes: r.mins, profit: (r.mins / 60) * cs.hourlyRate, category: 'Control X' });
          }
          entry.hours = Math.round(entry.tasks.reduce((s, t) => s + t.minutes / 60, 0) * 100) / 100;
          ne[days[di]] = entry;
          await db.saveEntry(entry);
        }
        const us = { ...cs, transitionFeb26Imported: true };
        await db.saveSettings(us);
        setSettings(us);
        setEntries(ne);
        latest = ne;
      }

      // One-time: mark every task dated before 2026-06-01 as paid
      if (!cs.paidPreJun2026Imported) {
        const changed: WorkDay[] = [];
        Object.keys(latest).forEach(ds => {
          if (ds >= '2026-06-01') return;
          const e = latest[ds];
          if (!e.tasks?.some(t => !t.isPaid)) return;
          const ue = { ...e, tasks: e.tasks.map(t => t.isPaid ? t : { ...t, isPaid: true }) };
          latest[ds] = ue;
          changed.push(ue);
        });
        for (const ue of changed) await db.saveEntry(ue);
        const us = { ...cs, transitionFeb26Imported: true, paidPreJun2026Imported: true };
        await db.saveSettings(us);
        setSettings(us);
        if (changed.length) setEntries(p => ({ ...p, ...Object.fromEntries(changed.map(e => [e.date, e])) }));
      }
      setDataLoaded(true);
    };
    load();
  }, [user, authLoading]);

  const periodId = useMemo(() =>
    `${selectedDate.getFullYear()}-${String(selectedDate.getMonth() + 1).padStart(2, '0')}`,
    [selectedDate]);

  const isPaid = useMemo(() => periodStates[periodId]?.isPaid || false, [periodStates, periodId]);

  const getCfg = (cat: TaskCategory, pid: string): CategoryConfig =>
    periodStates[pid]?.categoriesConfig?.[cat] ?? settings.categoriesConfig?.[cat] ?? DEFAULT_SETTINGS.categoriesConfig![cat];

  const rate = useMemo(() => getCfg('Control X', periodId).rate, [periodStates, periodId, settings]);

  const currentPeriodCategoriesConfig = useMemo(() => ({
    'Control X': getCfg('Control X', periodId),
    'Franco': getCfg('Franco', periodId),
  }), [periodStates, periodId, settings]);

  const calDays = useMemo(() => {
    const y = selectedDate.getFullYear(), m = selectedDate.getMonth();
    const first = new Date(y, m, 1).getDay();
    const last = new Date(y, m + 1, 0).getDate();
    const days: (Date | null)[] = Array(first).fill(null);
    for (let i = 1; i <= last; i++) days.push(new Date(y, m, i));
    return days;
  }, [selectedDate]);

  const getEntry = (ds: string): WorkDay =>
    entries[ds] || { date: ds, hours: 0, isAbsent: false, isHoliday: false, isVacation: false, note: '', tasks: [] };

  const tasks = useMemo(() => {
    let list: { date: string; task: DayTask }[] = [];
    Object.keys(entries).sort().forEach(ds => {
      const d = new Date(ds + 'T12:00:00');
      if (!showAllPending && (d.getMonth() !== selectedDate.getMonth() || d.getFullYear() !== selectedDate.getFullYear())) return;
      (entries[ds].tasks || []).forEach(t => {
        if (showAllPending && t.isPaid) return;
        if (t.code.toLowerCase().includes(filterTerm.toLowerCase()) && (filterCategory === 'all' || t.category === filterCategory))
          list.push({ date: ds, task: t });
      });
    });
    if (groupMode === 'none') return { type: 'flat' as const, data: list };
    const g: Record<string, typeof list> = {};
    list.forEach(item => {
      const k = groupMode === 'date' ? item.date : groupMode === 'code' ? item.task.code : item.task.category;
      if (!g[k]) g[k] = [];
      g[k].push(item);
    });
    return { type: 'grouped' as const, data: g };
  }, [entries, selectedDate, filterTerm, filterCategory, groupMode, showAllPending]) as
    { type: 'flat'; data: { date: string; task: DayTask }[] } |
    { type: 'grouped'; data: Record<string, { date: string; task: DayTask }[]> };

  const visibleList = useMemo(() =>
    tasks.type === 'flat' ? tasks.data : Object.values(tasks.data).flat(), [tasks]);

  const { isAllSel, isSomeSel, selCount, selSum } = useMemo(() => {
    const sel = visibleList.filter(i => !!selectedTasks[i.task.id]);
    return { isAllSel: visibleList.length > 0 && sel.length === visibleList.length, isSomeSel: sel.length > 0, selCount: sel.length, selSum: sel.reduce((a, i) => a + i.task.profit, 0) };
  }, [visibleList, selectedTasks]);

  const toggleSel = (date: string, id: string, profit: number) => {
    setSelectedTasks(p => { const n = { ...p }; if (n[id]) delete n[id]; else n[id] = { date, profit }; return n; });
  };

  const toggleAllSel = () => {
    const ids = visibleList.map(i => i.task.id);
    const all = ids.every(id => !!selectedTasks[id]);
    setSelectedTasks(p => {
      const n = { ...p };
      if (all) ids.forEach(id => delete n[id]);
      else visibleList.forEach(i => { n[i.task.id] = { date: i.date, profit: i.task.profit }; });
      return n;
    });
  };

  const markPaid = async (paid: boolean) => {
    const upd = { ...entries };
    const byDate: Record<string, string[]> = {};
    Object.entries(selectedTasks).forEach(([id, v]) => {
      const val = v as { date: string; profit: number };
      if (!byDate[val.date]) byDate[val.date] = [];
      byDate[val.date].push(id);
    });
    for (const [ds, ids] of Object.entries(byDate)) {
      const e = upd[ds];
      if (e?.tasks) {
        const dd = new Date(ds + 'T12:00:00');
        const pid = `${dd.getFullYear()}-${String(dd.getMonth() + 1).padStart(2, '0')}`;
        const ut = e.tasks.map(t => ids.includes(t.id) ? { ...t, isPaid: paid } : t);
        const uh = ut.reduce((s, t) => { const c = getCfg(t.category, pid); return s + (c.type === 'hourly' ? t.minutes / 60 : 0); }, 0);
        const ue = { ...e, tasks: ut, hours: Math.round(uh * 100) / 100 };
        upd[ds] = ue;
        await db.saveEntry(ue);
      }
    }
    setEntries(upd);
    setSelectedTasks({});
  };

  const taskAction = async (ds: string, action: 'add' | 'remove' | 'update', taskId?: string, data?: Partial<DayTask>) => {
    const entry = getEntry(ds);
    let list = [...(entry.tasks || [])];
    const d = new Date(ds + 'T12:00:00');
    const pid = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

    // true si la tarea que llevaba los viáticos del día se borró o dejó de ser Control X
    let viaticoFreed = false;

    if (action === 'add' && data) {
      const cat = data.category || 'Control X';
      const cfg = getCfg(cat, pid);
      let mins = 0, units = 0, profit = 0;
      if (cfg.type === 'product') { units = 1; profit = data.customRate ?? cfg.rate; }
      else { mins = data.minutes ?? 0; profit = (mins / 60) * cfg.rate; }
      list.push({
        id: Math.random().toString(36).slice(2, 11), code: data.code || '', minutes: mins, units, customRate: data.customRate, profit, category: cat,
        start: data.start, end: data.end, rawMinutes: data.rawMinutes,
      });
    } else if (action === 'remove' && taskId) {
      if (list.find(t => t.id === taskId)?.viaticoMinutes) viaticoFreed = true;
      list = list.filter(t => t.id !== taskId);
    } else if (action === 'update' && taskId && data) {
      list = list.map(t => {
        if (t.id !== taskId) return t;
        const cat = data.category ?? t.category;
        const cfg = getCfg(cat, pid);
        let mins = data.minutes ?? t.minutes, units = data.units ?? (t.units || 0);
        const cr = data.customRate ?? t.customRate;
        let viaticoMinutes = t.viaticoMinutes;
        // Si deja de ser Control X por hora, le saco los viáticos para pasárselos a otra tarea
        if (viaticoMinutes && (cat !== 'Control X' || cfg.type !== 'hourly')) {
          mins = Math.max(0, mins - viaticoMinutes);
          viaticoMinutes = undefined;
          viaticoFreed = true;
        }
        let profit = 0;
        if (cfg.type === 'product') { units = 1; mins = 0; profit = cr ?? cfg.rate; }
        else { if (mins === 0 && units > 0) mins = units; units = 0; profit = (mins / 60) * cfg.rate; }
        return { ...t, ...data, category: cat, minutes: mins, units, customRate: cr, profit, viaticoMinutes };
      });
    }

    // Viáticos: +1.5 hs una vez por día con trabajo de Control X, sumadas dentro de una tarea (sin línea aparte).
    // Solo al cargar trabajo nuevo o si se movieron, para no tocar días viejos.
    const cx = getCfg('Control X', pid);
    if ((action === 'add' || viaticoFreed) && cx.type === 'hourly') {
      list = assignViatico(list, action === 'add' ? list.length - 1 : null, cx.rate);
    }

    const hours = list.reduce((s, t) => { const c = getCfg(t.category, pid); return s + (c.type === 'hourly' ? t.minutes / 60 : 0); }, 0);
    const ue: WorkDay = { ...entry, tasks: list, hours: Math.round(hours * 100) / 100 };
    setEntries(p => ({ ...p, [ds]: ue }));
    try {
      await db.saveEntry(ue);
      setSaveError(null);
    } catch (e: any) {
      console.error('saveEntry failed:', e);
      setSaveError(e?.code === 'permission-denied' ? 'Sin permisos de escritura en Firestore.' : 'Error al guardar. Verificá la conexión.');
    }
  };

  const addTask = () => {
    if (!dayModal || !newTaskCode) return;
    const cfg = getCfg(newTaskCategory, periodId);
    if (cfg.type === 'product') {
      taskAction(dayModal, 'add', undefined, { code: newTaskCode, units: 1, category: newTaskCategory, customRate: newTaskCustomRate !== '' ? parseFloat(newTaskCustomRate) || 0 : undefined });
    } else {
      const mins = Math.round((parseFloat(newTaskHours.replace(',', '.')) || 0) * 60);
      if (!mins) return;
      taskAction(dayModal, 'add', undefined, { code: newTaskCode, minutes: mins, category: newTaskCategory });
    }
    const defaultCode = newTaskCategory === 'Control X' ? 'TALLER' : '';
    setNewTaskCode(defaultCode); setNewTaskHours(''); setNewTaskCustomRate('');
  };

  // ── Fichaje ────────────────────────────────────────────────────────────
  // Evita doble registro si se toca "Salida" dos veces antes de re-renderizar
  const clockOutLock = useRef<string | null>(null);

  const clockIn = async (code: string) => {
    if (clock) return;
    const c: ActiveClock = { start: new Date().toISOString(), code };
    setClock(c);
    try { await db.saveClock(c); setSaveError(null); }
    catch (e) { console.error('saveClock failed:', e); setSaveError('No se pudo guardar la entrada. Verificá la conexión.'); }
  };

  const clockOut = () => {
    if (!clock || clockOutLock.current === clock.start) return;
    const s = new Date(clock.start), e = new Date();
    const raw = Math.max(0, Math.round((e.getTime() - s.getTime()) / 60000));
    if (raw > 16 * 60 && !window.confirm(`La entrada fue el ${s.toLocaleString('es-AR')} (${formatHM(raw)} hs). ¿Registrar igual?`)) return;
    clockOutLock.current = clock.start;
    // Sin await: la UI se actualiza al instante y Firestore sincroniza cuando haya señal
    taskAction(localDateStr(s), 'add', undefined, {
      code: clock.code, category: 'Control X', minutes: roundToHalfHour(raw), rawMinutes: raw,
      start: hhmm(s), end: hhmm(e),
    });
    setClock(null);
    db.saveClock(null).catch(err => {
      console.error('saveClock failed:', err);
      setSaveError('No se pudo cerrar el fichaje. Verificá la conexión.');
    });
  };

  const clockCancel = async () => {
    if (!clock || !window.confirm('¿Descartar la entrada marcada sin registrar horas?')) return;
    setClock(null);
    await db.saveClock(null);
  };

  const clockAdjustStart = async (time: string) => {
    if (!clock || !time) return;
    const s = new Date(clock.start);
    const [h, m] = time.split(':').map(Number);
    s.setHours(h, m, 0, 0);
    if (s.getTime() > Date.now()) return;
    const c = { ...clock, start: s.toISOString() };
    setClock(c);
    await db.saveClock(c);
  };

  // Atajos del ícono de la app: ?fichar=entrada / ?fichar=salida
  useEffect(() => {
    if (shortcutHandled.current || !user || !clockLoaded || !dataLoaded) return;
    const params = new URLSearchParams(window.location.search);
    const action = params.get('fichar');
    if (!action) return;
    shortcutHandled.current = true;
    params.delete('fichar');
    const qs = params.toString();
    window.history.replaceState(null, '', window.location.pathname + (qs ? `?${qs}` : '') + window.location.hash);
    if (action === 'entrada' && !clock) clockIn('TALLER');
    else if (action === 'salida' && clock) clockOut();
  }, [user, clockLoaded, dataLoaded, clock]);

  const navDay = (dir: number) => {
    if (!dayModal) return;
    const d = new Date(dayModal + 'T12:00:00');
    d.setDate(d.getDate() + dir);
    setDayModal(d.toISOString().split('T')[0]);
  };

  const summary = useMemo(() => {
    let totalHours = 0, totalAmount = 0, holAmt = 0, vacAmt = 0;
    const br = getCfg('Control X', periodId).rate;
    calDays.forEach(d => {
      if (!d) return;
      const e = entries[d.toISOString().split('T')[0]];
      if (e) {
        totalHours += e.hours || 0;
        (e.tasks || []).forEach(t => { totalAmount += t.profit || 0; });
        if (e.isHoliday) holAmt += 8 * br;
        if (e.isVacation) vacAmt += 8 * br;
      }
    });
    totalAmount += holAmt + vacAmt;
    return { totalHours, totalAmount, holidayHours: 0, holidayAmount: holAmt, vacationHours: 0, vacationAmount: vacAmt, grandTotal: totalAmount, appliedHourlyRate: br, advanceDeduction: 0, currentInstallmentNumber: 0 };
  }, [calDays, entries, periodId, settings, periodStates]);

  if (authLoading) return (
    <div className="min-h-screen flex items-center justify-center" style={{ background: S.bg }}>
      <Loader2 className="animate-spin" size={20} style={{ color: S.accent }} />
    </div>
  );
  if (!user) return <Login />;

  /** Selector de código (Control X) o texto libre (Franco) */
  const codeEditor = (date: string, task: DayTask, fontSize = 12) => task.category === 'Control X'
    ? (
      <select value={CX_CODES.includes(task.code as any) ? task.code : 'OTRO'}
        onChange={e => taskAction(date, 'update', task.id, { code: e.target.value })}
        style={{ ...selectStyle, background: 'transparent', border: 'none', fontSize, fontWeight: 500, padding: '0 4px', color: task.isPaid ? S.text3 : S.text, textDecoration: task.isPaid ? 'line-through' : 'none' }}>
        {CX_CODES.map(c => <option key={c} value={c}>{c}</option>)}
      </select>
    ) : (
      <input type="text" value={task.code}
        onChange={e => taskAction(date, 'update', task.id, { code: e.target.value.toUpperCase() })}
        className="w-full font-medium min-w-0"
        style={{ fontSize, background: 'transparent', border: 'none', color: task.isPaid ? S.text3 : S.text, textDecoration: task.isPaid ? 'line-through' : 'none' }}
      />
    );

  /** Campo de horas (o valor, si la categoría es por producto) de una tarea */
  const amountField = (date: string, task: DayTask, isProduct: boolean, rate: number, width: number) => (
    <NumField
      value={isProduct ? (task.customRate ?? rate) : parseFloat((task.minutes / 60).toFixed(2))}
      onCommit={v => taskAction(date, 'update', task.id, isProduct ? { customRate: v } : { minutes: Math.round(v * 60), units: 0 })}
      style={{ ...inputStyle, width, textAlign: 'center', fontSize: 13, color: isProduct ? S.accent : S.text2 }}
    />
  );

  const categorySelect = (date: string, task: DayTask, style?: React.CSSProperties) => (
    <select value={task.category} onChange={e => taskAction(date, 'update', task.id, { category: e.target.value as any })} style={{ ...selectStyle, ...style }}>
      <option value="Control X">Control X</option>
      <option value="Franco">Franco</option>
    </select>
  );

  const timeRange = (task: DayTask) => task.start && task.end ? (
    <span className="text-[10px] font-mono shrink-0" style={{ color: S.text3 }}
      title={task.rawMinutes != null ? `Real: ${formatHM(task.rawMinutes)} hs` : undefined}>
      {task.start}–{task.end}
    </span>
  ) : null;

  const renderRow = (date: string, task: DayTask) => {
    const d = new Date(date + 'T12:00:00');
    const pid = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const cfg = getCfg(task.category, pid);
    const isProduct = cfg.type === 'product';
    const isSel = !!selectedTasks[task.id];

    if (isMobile) return (
      <div key={task.id} className="flex items-start gap-3 px-3 py-2.5"
        style={{ borderBottom: `1px solid ${S.border2}`, background: isSel ? 'rgba(91,168,173,0.05)' : 'transparent' }}>
        <input type="checkbox" checked={isSel} onChange={() => toggleSel(date, task.id, task.profit)}
          className="mt-1 shrink-0" style={{ accentColor: S.accent, width: 16, height: 16 }} />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-xs font-semibold" style={{ color: S.text }}>{d.getDate()} {MONTHS[d.getMonth()].slice(0, 3)}</span>
            {codeEditor(date, task, 13)}
            {timeRange(task)}
            {task.isPaid && <span className="badge badge-green">Pagado</span>}
          </div>
          <div className="flex items-center gap-2 mt-1.5">
            {categorySelect(date, task)}
            {amountField(date, task, isProduct, cfg.rate, 64)}
            <span className="text-[10px]" style={{ color: S.text3 }}>{isProduct ? '$' : 'hs'}</span>
          </div>
        </div>
        <div className="text-right text-sm font-mono font-semibold shrink-0 mt-0.5" style={{ color: S.accent }}>
          {formatCurrency(task.profit)}
        </div>
      </div>
    );

    return (
      <div
        key={task.id}
        className="grid items-center"
        style={{
          gridTemplateColumns: '32px 64px 1fr 100px 120px 110px',
          padding: '7px 16px',
          borderBottom: `1px solid ${S.border2}`,
          background: isSel ? 'rgba(91,168,173,0.05)' : 'transparent',
        }}
        onMouseEnter={e => { if (!isSel) e.currentTarget.style.background = `${S.s2}80`; }}
        onMouseLeave={e => { e.currentTarget.style.background = isSel ? 'rgba(91,168,173,0.05)' : 'transparent'; }}
      >
        <div className="flex justify-center">
          <input type="checkbox" checked={isSel} onChange={() => toggleSel(date, task.id, task.profit)} style={{ accentColor: S.accent, width: 13, height: 13, cursor: 'pointer' }} />
        </div>
        <div className="flex flex-col">
          <span className="text-xs font-semibold" style={{ color: S.text }}>{d.getDate()}</span>
          <span className="text-[10px]" style={{ color: S.text3 }}>{MONTHS[d.getMonth()].slice(0, 3)}</span>
        </div>
        <div className="pr-3 flex items-center gap-2 min-w-0">
          {codeEditor(date, task)}
          {timeRange(task)}
          {task.isPaid && <span className="shrink-0 badge badge-green">Pagado</span>}
        </div>
        <div>{categorySelect(date, task, { width: '100%' })}</div>
        <div className="flex justify-center">{amountField(date, task, isProduct, cfg.rate, 80)}</div>
        <div className="text-right text-sm font-mono font-semibold pr-1" style={{ color: S.accent }}>
          {formatCurrency(task.profit)}
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen pb-28" style={{ background: S.bg, color: S.text }}>

      {/* Header */}
      <header
        className="sticky top-0 z-30 px-4 sm:px-6 h-14 flex items-center justify-between"
        style={{ background: `${S.bg}F0`, borderBottom: `1px solid ${S.border}`, backdropFilter: 'blur(8px)' }}
      >
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-md flex items-center justify-center" style={{ background: S.s2, border: `1px solid ${S.border}` }}>
            <span className="text-sm font-bold" style={{ color: S.accent }}>S</span>
          </div>
          <span className="text-sm font-semibold" style={{ color: S.text }}>SUMMA</span>
          <span className="text-xs px-1.5 py-0.5 rounded" style={{ background: S.s2, color: S.text3, border: `1px solid ${S.border}` }}>2.0</span>
        </div>

        <div className="flex items-center gap-1">
          <button
            onClick={() => setIsCalcOpen(true)}
            title="Calculadora de horas"
            className="p-2 rounded-md transition-colors"
            style={{ color: S.text3 }}
            onMouseEnter={e => { e.currentTarget.style.color = S.text; e.currentTarget.style.background = S.s2; }}
            onMouseLeave={e => { e.currentTarget.style.color = S.text3; e.currentTarget.style.background = 'transparent'; }}
          >
            <Calculator size={15} />
          </button>
          <button
            onClick={() => setIsSettingsOpen(true)}
            className="p-2 rounded-md transition-colors"
            style={{ color: S.text3 }}
            onMouseEnter={e => { e.currentTarget.style.color = S.text; e.currentTarget.style.background = S.s2; }}
            onMouseLeave={e => { e.currentTarget.style.color = S.text3; e.currentTarget.style.background = 'transparent'; }}
          >
            <SettingsIcon size={15} />
          </button>
          <button
            onClick={() => signOut(auth)}
            className="p-2 rounded-md transition-colors"
            style={{ color: S.text3 }}
            onMouseEnter={e => { e.currentTarget.style.color = S.red; e.currentTarget.style.background = S.s2; }}
            onMouseLeave={e => { e.currentTarget.style.color = S.text3; e.currentTarget.style.background = 'transparent'; }}
          >
            <LogOut size={15} />
          </button>
        </div>
      </header>

      {saveError && (
        <div className="sticky top-14 z-20 px-6 py-2 text-xs font-medium flex items-center justify-between"
          style={{ background: 'rgba(248,113,113,0.1)', borderBottom: '1px solid rgba(248,113,113,0.25)', color: '#F87171' }}>
          <span>⚠ {saveError}</span>
          <button onClick={() => setSaveError(null)} style={{ color: '#F87171', opacity: 0.6 }}>✕</button>
        </div>
      )}

      <main className="max-w-5xl mx-auto px-4 py-6 space-y-8">

        {/* Fichaje */}
        {(() => {
          const cd = clock ? new Date(clock.start) : new Date();
          const cds = localDateStr(cd);
          const cpid = cds.slice(0, 7);
          return (
            <ClockCard
              clock={clock}
              rate={getCfg('Control X', cpid).rate}
              hasViatico={dayHasViatico(getEntry(cds).tasks)}
              onIn={clockIn} onOut={clockOut} onCancel={clockCancel} onAdjustStart={clockAdjustStart}
            />
          );
        })()}

        {/* Period + Summary */}
        <div className="space-y-4">
          <PeriodSelector selectedDate={selectedDate} onDateChange={setSelectedDate} />
          <SummaryPanel summary={summary} settings={settings} dailyData={[]} isPeriodPaid={isPaid}
            onTogglePaid={async () => {
              const state = { id: periodId, isPaid: !isPaid, hourlyRate: rate };
              setPeriodStates(p => ({ ...p, [periodId]: state }));
              await db.savePeriodState(state);
            }}
          />
        </div>

        {/* Calendar */}
        <section>
          <div className="flex items-center gap-2 mb-3">
            <LayoutGrid size={12} style={{ color: S.text3 }} />
            <p className="section-label">Calendario</p>
          </div>
          <div className="card overflow-hidden">
            {/* Day headers */}
            <div className="grid grid-cols-7" style={{ borderBottom: `1px solid ${S.border}` }}>
              {['Dom','Lun','Mar','Mié','Jue','Vie','Sáb'].map(d => (
                <div key={d} className="py-2 text-center text-xs font-medium" style={{ color: S.text3 }}>{d}</div>
              ))}
            </div>
            {/* Days */}
            <div className="grid grid-cols-7" style={{ gap: 1, background: S.border }}>
              {calDays.map((date, idx) => {
                if (!date) return <div key={`e-${idx}`} style={{ background: S.bg, minHeight: 68 }} />;
                const ds = date.toISOString().split('T')[0];
                const entry = getEntry(ds);
                const pct = Math.min(100, (entry.hours / settings.dailyTargetHours) * 100);
                const isToday = new Date().toDateString() === date.toDateString();
                const met = entry.hours >= settings.dailyTargetHours;
                return (
                  <button
                    key={ds} onClick={() => setDayModal(ds)}
                    className="flex flex-col p-2 text-left transition-colors"
                    style={{
                      background: entry.isHoliday ? 'rgba(251,191,36,0.06)' : entry.isVacation ? 'rgba(139,92,246,0.06)' : S.surface,
                      minHeight: 68, outline: 'none',
                      border: isToday ? `1px solid ${S.accent}` : '1px solid transparent',
                    }}
                    onMouseEnter={e => { e.currentTarget.style.background = S.s2; }}
                    onMouseLeave={e => { e.currentTarget.style.background = entry.isHoliday ? 'rgba(251,191,36,0.06)' : entry.isVacation ? 'rgba(139,92,246,0.06)' : S.surface; }}
                  >
                    <span className="text-xs font-medium" style={{ color: isToday ? S.accent : S.text3 }}>{date.getDate()}</span>
                    {entry.hours > 0 && (
                      <span className="text-xs font-mono font-semibold mt-auto" style={{ color: met ? S.accent : S.text2 }}>
                        {entry.hours.toFixed(1)}h
                      </span>
                    )}
                    <div className="w-full mt-1" style={{ height: 2, background: S.border2, borderRadius: 1 }}>
                      <div style={{ width: `${pct}%`, height: '100%', background: met ? S.accent : S.text3, borderRadius: 1, transition: 'width 0.3s' }} />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Task list */}
        <section>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <List size={12} style={{ color: S.text3 }} />
              <p className="section-label">{showAllPending ? 'Pendientes de cobro' : 'Trabajos del mes'}</p>
            </div>
            {/* Filters */}
            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              <button
                onClick={() => setShowAllPending(v => !v)}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-[10px] font-semibold transition-colors"
                style={{
                  background: showAllPending ? 'rgba(91,168,173,0.12)' : S.s2,
                  color: showAllPending ? S.accent : S.text3,
                  border: `1px solid ${showAllPending ? 'rgba(91,168,173,0.3)' : S.border}`,
                }}
                title="Mostrar trabajos sin cobrar de todos los meses"
              >
                <Wallet size={11} /> Pendientes
              </button>
              <div className="relative flex-1 sm:flex-none min-w-[110px]">
                <Search size={11} className="absolute left-2.5 top-1/2 -translate-y-1/2" style={{ color: S.text3 }} />
                <input
                  type="text" placeholder="Buscar..." value={filterTerm} onChange={e => setFilterTerm(e.target.value)}
                  className="text-xs pl-7 pr-3 py-1.5 rounded-md w-full sm:w-32"
                  style={{ background: S.s2, border: `1px solid ${S.border}`, color: S.text }}
                />
              </div>
              <div className="flex rounded-md overflow-hidden" style={{ border: `1px solid ${S.border}` }}>
                {(['all', 'Control X', 'Franco'] as const).map(cat => (
                  <button key={cat} onClick={() => setFilterCategory(cat)}
                    className="px-2.5 py-1.5 text-[10px] font-semibold transition-colors whitespace-nowrap"
                    style={{ background: filterCategory === cat ? S.s2 : 'transparent', color: filterCategory === cat ? S.text : S.text3 }}
                  >
                    {cat === 'all' ? 'Todos' : cat}
                  </button>
                ))}
              </div>
              <select value={groupMode} onChange={e => setGroupMode(e.target.value as any)} style={{ ...selectStyle, padding: '5px 8px' }}>
                <option value="none">Sin agrupar</option>
                <option value="date">Por fecha</option>
                <option value="code">Por código</option>
                <option value="category">Por categoría</option>
              </select>
            </div>
          </div>

          <div className="card overflow-hidden">
            {/* Header row */}
            {isMobile ? (
              <label className="flex items-center gap-3 px-3 py-2 text-[10px] font-semibold uppercase tracking-wider" style={{ borderBottom: `1px solid ${S.border}`, background: S.s2, color: S.text3 }}>
                <input type="checkbox" checked={isAllSel} ref={el => { if (el) el.indeterminate = isSomeSel && !isAllSel; }} onChange={toggleAllSel}
                  style={{ accentColor: S.accent, width: 16, height: 16 }} />
                Seleccionar todo
              </label>
            ) : (
              <div className="grid items-center px-4 py-2" style={{ gridTemplateColumns: '32px 64px 1fr 100px 120px 110px', borderBottom: `1px solid ${S.border}`, background: S.s2 }}>
                <div className="flex justify-center">
                  <input type="checkbox" checked={isAllSel} ref={el => { if (el) el.indeterminate = isSomeSel && !isAllSel; }} onChange={toggleAllSel}
                    style={{ accentColor: S.accent, width: 13, height: 13, cursor: 'pointer' }} />
                </div>
                {['Fecha','Código','Cat.','Tiempo','Ganancia'].map(h => (
                  <div key={h} className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: S.text3 }}>{h}</div>
                ))}
              </div>
            )}

            <div style={{ maxHeight: isMobile ? 'none' : 520, overflowY: isMobile ? 'visible' : 'auto' }}>
              {tasks.type === 'flat' ? (
                tasks.data.length === 0
                  ? <div className="py-10 text-center text-xs" style={{ color: S.text3 }}>Sin registros para estos filtros</div>
                  : tasks.data.map(({ date, task }) => renderRow(date, task))
              ) : (
                Object.entries(tasks.data).map(([key, items]) => (
                  <div key={key}>
                    <div className="sticky top-0 px-4 py-2 flex items-center justify-between z-10" style={{ background: `${S.bg}F8`, borderBottom: `1px solid ${S.border2}`, backdropFilter: 'blur(4px)' }}>
                      <span className="text-xs font-semibold" style={{ color: S.text }}>
                        {groupMode === 'date' ? `${key.split('-')[2]}/${key.split('-')[1]}/${key.split('-')[0]}` : key}
                      </span>
                      <div className="flex gap-4 text-xs font-mono">
                        <span style={{ color: S.text3 }}>{items.length} reg</span>
                        <span style={{ color: S.accent }}>{formatCurrency(items.reduce((s, i) => s + i.task.profit, 0))}</span>
                      </div>
                    </div>
                    {items.map(({ date, task }) => renderRow(date, task))}
                  </div>
                ))
              )}
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between px-4 py-2" style={{ borderTop: `1px solid ${S.border2}`, background: S.s2 }}>
              <span className="text-[10px]" style={{ color: S.text3 }}>
                {visibleList.length} registros
              </span>
              <div className="flex items-center gap-1.5 text-xs font-mono">
                <span style={{ color: S.text3 }}>Total:</span>
                <span className="font-semibold" style={{ color: S.accent }}>
                  {formatCurrency(visibleList.reduce((s, i) => s + i.task.profit, 0))}
                </span>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Day modal */}
      {dayModal && (() => {
        const dd = new Date(dayModal + 'T12:00:00');
        const dayPid = dayModal.slice(0, 7);
        const dayEntry = getEntry(dayModal);
        const newCfg = getCfg(newTaskCategory, dayPid);
        const newProfit = (() => {
          if (newCfg.type === 'product') return parseFloat(newTaskCustomRate.replace(',', '.')) || newCfg.rate;
          const h = parseFloat(newTaskHours.replace(',', '.')) || 0;
          // Igual que al guardar: el primer trabajo de Control X del día ya incluye los viáticos
          const v = newTaskCategory === 'Control X' && h > 0 && !dayHasViatico(dayEntry.tasks) ? VIATICO_MINUTES / 60 : 0;
          return (h + v) * newCfg.rate;
        })();
        const iconBtn = (onClick: () => void, child: React.ReactNode) => (
          <button onClick={onClick} className="p-1.5 rounded transition-colors" style={{ color: S.text3 }}
            onMouseEnter={e => e.currentTarget.style.color = S.text} onMouseLeave={e => e.currentTarget.style.color = S.text3}>{child}</button>
        );
        const paidBtn = (task: DayTask) => (
          <button onClick={() => taskAction(dayModal, 'update', task.id, { isPaid: !task.isPaid })}
            className="p-1 rounded transition-colors shrink-0" title={task.isPaid ? 'Marcar pendiente' : 'Marcar pagado'}
            style={{ color: task.isPaid ? S.green : S.text3 }}><Check size={isMobile ? 16 : 13} strokeWidth={2.5} /></button>
        );
        const trashBtn = (task: DayTask) => (
          <button onClick={() => taskAction(dayModal, 'remove', task.id)} title="Borrar"
            className={`p-1 rounded transition-opacity shrink-0 ${isMobile ? '' : 'opacity-0 group-hover:opacity-100'}`} style={{ color: S.text3 }}
            onMouseEnter={e => e.currentTarget.style.color = S.red} onMouseLeave={e => e.currentTarget.style.color = S.text3}><Trash2 size={isMobile ? 16 : 13} /></button>
        );
        const newCodeField = newTaskCategory === 'Control X'
          ? (
            <select value={newTaskCode} onChange={e => setNewTaskCode(e.target.value)}
              style={{ ...selectStyle, background: 'transparent', border: 'none', fontSize: 13, fontWeight: 500, color: S.text, padding: '0 4px' }}>
              {CX_CODES.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          ) : (
            <input type="text" placeholder="Descripción..." value={newTaskCode}
              onChange={e => setNewTaskCode(e.target.value.toUpperCase())}
              className="w-full text-sm font-medium min-w-0"
              style={{ background: 'transparent', border: 'none', color: S.text }}
            />
          );
        const newCategoryField = (
          <select value={newTaskCategory}
            onChange={e => {
              const cat = e.target.value as 'Control X' | 'Franco';
              setNewTaskCategory(cat);
              setNewTaskCode(cat === 'Control X' ? 'TALLER' : '');
            }}
            style={selectStyle}>
            <option value="Control X">Control X</option>
            <option value="Franco">Franco</option>
          </select>
        );
        const newAmountField = newCfg.type === 'product'
          ? <input type="text" inputMode="decimal" placeholder="Valor" value={newTaskCustomRate} onChange={e => setNewTaskCustomRate(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') addTask(); }} style={{ ...inputStyle, width: 90, textAlign: 'center', fontSize: 13, color: S.accent }} />
          : <input type="text" inputMode="decimal" placeholder="Horas" value={newTaskHours} onChange={e => setNewTaskHours(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') addTask(); }} style={{ ...inputStyle, width: 90, textAlign: 'center', fontSize: 13 }} />;
        const addBtn = (
          <button onClick={addTask} disabled={!newTaskCode}
            className="p-1.5 rounded-md transition-colors flex items-center justify-center shrink-0"
            style={{ background: S.accent, color: S.bg, opacity: !newTaskCode ? 0.4 : 1, cursor: !newTaskCode ? 'not-allowed' : 'pointer', width: isMobile ? 40 : undefined, height: isMobile ? 34 : undefined }}
          >
            <Plus size={14} strokeWidth={2.5} />
          </button>
        );

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center sm:p-4" style={{ background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(6px)' }}>
            <div className="card w-full max-w-3xl flex flex-col" style={isMobile ? { height: '100dvh', borderRadius: 0, border: 'none' } : { maxHeight: '88vh', borderRadius: 10 }}>
              {/* Modal header */}
              <div className="flex items-center justify-between px-3 sm:px-5 py-3 gap-2" style={{ borderBottom: `1px solid ${S.border}` }}>
                <div className="flex items-center gap-1 sm:gap-3 min-w-0">
                  {iconBtn(() => navDay(-1), <ChevronLeft size={16} />)}
                  <div className="whitespace-nowrap">
                    <span className="text-xl font-bold" style={{ color: S.text }}>{dd.getDate()}</span>
                    <span className="text-sm ml-2" style={{ color: S.text3 }}>
                      {isMobile ? MONTHS[dd.getMonth()].slice(0, 3) : `${MONTHS[dd.getMonth()]} ${dd.getFullYear()}`}
                    </span>
                  </div>
                  {iconBtn(() => navDay(1), <ChevronRight size={16} />)}
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <p className="text-[10px]" style={{ color: S.text3 }}>Total del día</p>
                    <p className="text-base sm:text-lg font-bold font-mono whitespace-nowrap" style={{ color: S.accent }}>
                      {formatCurrency((dayEntry.tasks || []).reduce((s, t) => s + t.profit, 0))}
                    </p>
                  </div>
                  <button onClick={() => setDayModal(null)} className="p-1.5 rounded-md transition-colors" style={{ color: S.text3, border: `1px solid ${S.border}` }} onMouseEnter={e => e.currentTarget.style.color = S.text} onMouseLeave={e => e.currentTarget.style.color = S.text3}>
                    ✕
                  </button>
                </div>
              </div>

              {/* Task columns header */}
              {!isMobile && (
                <div className="grid px-4 py-2 text-[10px] font-semibold uppercase tracking-wider" style={{ gridTemplateColumns: '1fr 120px 130px 100px 36px', borderBottom: `1px solid ${S.border2}`, color: S.text3, background: S.s2 }}>
                  <span>Código</span>
                  <span>Categoría</span>
                  <span className="text-center">Tiempo / Valor</span>
                  <span className="text-right">Ganancia</span>
                  <span />
                </div>
              )}

              <div className="flex-1 overflow-y-auto">
                {(dayEntry.tasks || []).map(task => {
                  const tc = getCfg(task.category, dayPid);
                  const ip = tc.type === 'product';
                  if (isMobile) return (
                    <div key={task.id} className="px-3 py-2.5" style={{ borderBottom: `1px solid ${S.border2}` }}>
                      <div className="flex items-center gap-1.5">
                        {paidBtn(task)}
                        <div className="flex-1 min-w-0 flex items-center gap-1.5">{codeEditor(dayModal, task, 14)}{timeRange(task)}</div>
                        {trashBtn(task)}
                      </div>
                      <div className="flex items-center gap-2 mt-1.5 pl-8">
                        {categorySelect(dayModal, task)}
                        {amountField(dayModal, task, ip, tc.rate, 64)}
                        <span className="text-[10px]" style={{ color: S.text3 }}>{ip ? '$' : 'hs'}</span>
                        <span className="ml-auto text-sm font-mono font-semibold" style={{ color: S.accent }}>{formatCurrency(task.profit)}</span>
                      </div>
                    </div>
                  );
                  return (
                    <div key={task.id} className="grid items-center px-4 py-2 group transition-colors" style={{ gridTemplateColumns: '1fr 120px 130px 100px 36px', borderBottom: `1px solid ${S.border2}` }}
                      onMouseEnter={e => e.currentTarget.style.background = `${S.s2}80`}
                      onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {paidBtn(task)}
                        {codeEditor(dayModal, task, 13)}
                        {timeRange(task)}
                      </div>
                      {categorySelect(dayModal, task)}
                      <div className="flex justify-center">{amountField(dayModal, task, ip, tc.rate, 90)}</div>
                      <div className="text-right text-sm font-mono font-semibold" style={{ color: S.accent }}>{formatCurrency(task.profit)}</div>
                      {trashBtn(task)}
                    </div>
                  );
                })}

                {/* Add row */}
                {isMobile ? (
                  <div className="px-3 py-3 space-y-2" style={{ background: 'rgba(91,168,173,0.03)' }}>
                    <div className="flex items-center gap-2">
                      <Tag size={14} style={{ color: S.text3, flexShrink: 0 }} />
                      <div className="flex-1 min-w-0">{newCodeField}</div>
                      {newCategoryField}
                    </div>
                    <div className="flex items-center gap-2 pl-6">
                      {newAmountField}
                      <span className="ml-auto text-sm font-mono" style={{ color: S.accent }}>{formatCurrency(newProfit)}</span>
                      {addBtn}
                    </div>
                  </div>
                ) : (
                  <div className="grid items-center px-4 py-2" style={{ gridTemplateColumns: '1fr 120px 130px 100px 36px', background: 'rgba(91,168,173,0.03)' }}>
                    <div className="flex items-center gap-2 min-w-0">
                      <Tag size={13} style={{ color: S.text3, flexShrink: 0 }} />
                      {newCodeField}
                    </div>
                    {newCategoryField}
                    <div className="flex justify-center">{newAmountField}</div>
                    <div className="text-right text-xs font-mono" style={{ color: S.accent }}>{formatCurrency(newProfit)}</div>
                    {addBtn}
                  </div>
                )}
              </div>

              {/* Hours summary */}
              <div className="px-5 py-3 flex items-center gap-4" style={{ borderTop: `1px solid ${S.border}`, background: S.s2, paddingBottom: isMobile ? 'max(12px, env(safe-area-inset-bottom))' : undefined }}>
                <Clock size={12} style={{ color: S.text3 }} />
                <span className="text-xs" style={{ color: S.text3 }}>Horas del día</span>
                <span className="text-sm font-bold font-mono" style={{ color: S.text }}>{dayEntry.hours.toFixed(2)} hs</span>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Bottom bar */}
      <div className="fixed bottom-0 left-0 right-0 z-40" style={{ background: `${S.bg}F0`, borderTop: `1px solid ${S.border}`, backdropFilter: 'blur(8px)', paddingBottom: 'env(safe-area-inset-bottom)' }}>
        <div className="max-w-5xl mx-auto px-3 sm:px-4 h-12 flex items-center justify-between gap-2">

          {selCount > 0 ? (
            <>
              <div className="flex items-center gap-2 sm:gap-3 text-xs min-w-0">
                <span className="badge badge-accent shrink-0">{selCount} sel.</span>
                <span className="truncate" style={{ color: S.text3 }}><span className="hidden sm:inline">Suma: </span><span className="font-mono font-semibold" style={{ color: S.text }}>{formatCurrency(selSum)}</span></span>
              </div>
              <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                <button onClick={() => setSelectedTasks({})} title="Limpiar selección" className="px-2 sm:px-3 py-1.5 rounded-md text-xs font-medium transition-colors" style={{ background: S.s2, color: S.text2, border: `1px solid ${S.border}` }}>{isMobile ? '✕' : 'Limpiar'}</button>
                <button onClick={() => markPaid(false)} className="px-2 sm:px-3 py-1.5 rounded-md text-xs font-medium transition-colors" style={{ background: S.s2, color: S.text2, border: `1px solid ${S.border}` }}>Pendiente</button>
                <button onClick={() => markPaid(true)} className="px-2 sm:px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5" style={{ background: 'rgba(62,207,110,0.12)', color: S.green, border: '1px solid rgba(62,207,110,0.25)' }}>
                  <Check size={11} strokeWidth={3} /> Pagados
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center gap-3 sm:gap-4 text-xs min-w-0">
                <span className="whitespace-nowrap" style={{ color: S.text3 }}><span className="hidden sm:inline">Horas mes: </span><span className="font-mono font-semibold" style={{ color: S.text }}>{summary.totalHours.toFixed(1)} hs</span></span>
                <span style={{ color: S.border }}>·</span>
                <span className="whitespace-nowrap" style={{ color: S.text3 }}><span className="hidden sm:inline">Cierre estimado: </span><span className="font-mono font-semibold" style={{ color: S.accent }}>{formatCurrency(summary.grandTotal)}</span></span>
              </div>
              <span className="text-[10px] whitespace-nowrap" style={{ color: S.text3 }}>{isMobile ? MONTHS[selectedDate.getMonth()].slice(0, 3) : MONTHS[selectedDate.getMonth()]} {selectedDate.getFullYear()}</span>
            </>
          )}
        </div>
      </div>

      <HoursCalculator isOpen={isCalcOpen} onClose={() => setIsCalcOpen(false)} />

      <SettingsModal isOpen={isSettingsOpen} onClose={() => setIsSettingsOpen(false)} settings={settings}
        currentPeriodCategoriesConfig={currentPeriodCategoriesConfig} currentPeriodId={periodId}
        onSave={async (ns, prConfig) => {
          const oldCfg = settings.categoriesConfig || DEFAULT_SETTINGS.categoriesConfig!;
          const us = { ...ns, categoriesConfig: ns.categoriesConfig || oldCfg };
          const cs: PeriodState = { id: periodId, isPaid: periodStates[periodId]?.isPaid || false, categoriesConfig: prConfig };
          const nps = { ...periodStates, [periodId]: cs };
          const toFreeze = new Set<string>();
          Object.keys(entries).forEach(ds => { const d = new Date(ds + 'T12:00:00'); const pid = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; if (pid < periodId) toFreeze.add(pid); });
          Object.keys(periodStates).forEach(pid => { if (pid < periodId) toFreeze.add(pid); });
          for (const pid of toFreeze) {
            if (!nps[pid]?.categoriesConfig) { nps[pid] = { ...(nps[pid] || { id: pid, isPaid: false }), categoriesConfig: oldCfg }; await db.savePeriodState(nps[pid]); }
          }
          setSettings(us); await db.saveSettings(us); setPeriodStates(nps); await db.savePeriodState(cs);
        }}
      />
    </div>
  );
}

export default App;
