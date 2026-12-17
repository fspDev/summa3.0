
export type TaskCategory = 'Control X' | 'Franco';

export interface CategoryConfig {
  rate: number;
  type: 'hourly' | 'product';
}

export interface DayTask {
  id: string;
  code: string;
  minutes: number;
  units?: number;
  customRate?: number;
  profit: number;
  category: TaskCategory;
  isPaid?: boolean;
  /** Hora real de entrada (HH:mm), si se cargó con horario o fichaje */
  start?: string;
  /** Hora real de salida (HH:mm) */
  end?: string;
  /** Minutos reales trabajados, antes de redondear */
  rawMinutes?: number;
  /** Minutos de viáticos ya incluidos en `minutes` (uno por día, no se muestran) */
  viaticoMinutes?: number;
}

/** Fichaje abierto: entrada marcada, salida pendiente */
export interface ActiveClock {
  /** Momento de la entrada (ISO 8601) */
  start: string;
  code: string;
}

export interface WorkDay {
  date: string;
  hours: number; 
  isAbsent: boolean;
  isHoliday: boolean;
  isVacation?: boolean;
  note: string;
  tasks: DayTask[]; 
}

export interface AppSettings {
  userName: string;
  hourlyRate: number;
  dailyTargetHours: number; 
  hasAdvance: boolean;
  advanceTotalAmount: number;
  advanceTotalInstallments: number;
  advanceStartPeriod: string;
  transitionFeb26Imported?: boolean;
  paidPreJun2026Imported?: boolean;
  categoriesConfig?: Record<TaskCategory, CategoryConfig>;
}

export interface PeriodState {
  id: string;
  isPaid: boolean;
  hourlyRate?: number;
  categoriesConfig?: Record<TaskCategory, CategoryConfig>;
}

export interface PeriodSummary {
  totalHours: number;
  totalAmount: number;
  holidayHours: number;
  holidayAmount: number;
  vacationHours: number;
  vacationAmount: number;
  advanceDeduction: number;
  currentInstallmentNumber: number;
  grandTotal: number;
  appliedHourlyRate: number;
}

export const DEFAULT_SETTINGS: AppSettings = {
  userName: 'Tu Nombre',
  hourlyRate: 18342,
  dailyTargetHours: 4,
  hasAdvance: false,
  advanceTotalAmount: 0,
  advanceTotalInstallments: 1,
  advanceStartPeriod: '',
  transitionFeb26Imported: false,
  paidPreJun2026Imported: false,
  categoriesConfig: {
    'Control X': { rate: 18342, type: 'hourly' },
    'Franco': { rate: 18342, type: 'hourly' }
  }
};
