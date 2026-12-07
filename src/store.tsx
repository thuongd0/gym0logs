import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { DEFAULT_SCHEDULE, Exercise, Preset, PRESETS, Workout, WORKOUTS } from './program';

export type SetLog = { kg: string; reps: string; done: boolean };
export type DayLog = {
  workout?: string | null; // ghi đè lịch mặc định; null = nghỉ
  sets: Record<string, SetLog[]>;
  habits: Record<string, boolean>;
  note: string;
  checkin: boolean;
  weight?: string;
  /** Nhật ký uống nước: mỗi lần bấm là một dòng, t = thời điểm (ms), ml = lượng */
  water?: WaterEntry[];
};
export type WaterEntry = { t: number; ml: number };
export type BodyEntry = { date: string; weight: string; waist: string; chest: string; arm: string };
export type Settings = {
  remind: boolean;
  remindHour: number;
  remindMin: number;
  evening: boolean;
  eveningHour: number;
  eveningMin: number;
  startDate: string;
  proteinTarget: number;
  restSec: number;
  /** Lịch tập theo thứ: 0 = CN, 1 = T2 ... giá trị là id buổi hoặc null = nghỉ */
  schedule: Record<number, string | null>;
  /** Giờ tập và thời lượng (phút), dùng khi thêm vào Lịch / Lời nhắc của iPhone */
  trainHour: number;
  trainMin: number;
  trainMins: number;
  /** id lịch "GymLog" trong app Lịch và danh sách "GymLog" trong Lời nhắc */
  calId: string | null;
  remListId: string | null;
  /** Đã kết nối Apple Sức khoẻ (HealthKit) */
  health: boolean;
  /** Uống nước: mục tiêu (ml) và nhắc định kỳ trong ngày */
  waterGoal: number;
  waterRemind: boolean;
  waterFrom: number;
  waterTo: number;
  waterEvery: number;
};
export type State = { days: Record<string, DayLog>; body: BodyEntry[]; settings: Settings; workouts: Record<string, Workout> };

const KEY = 'gymlog.v1';

// ---- Ngày tháng theo giờ máy (không dùng toISOString vì lệch múi giờ)
export const keyOf = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const parseKey = (k: string) => {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, m - 1, d);
};
export const addDays = (k: string, n: number) => {
  const d = parseKey(k);
  d.setDate(d.getDate() + n);
  return keyOf(d);
};
export const todayKey = () => keyOf(new Date());
export const mondayOf = (k: string) => {
  const d = parseKey(k);
  const off = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - off);
  return keyOf(d);
};

export const defaultSettings = (): Settings => ({
  remind: false,
  remindHour: 18,
  remindMin: 0,
  evening: false,
  eveningHour: 21,
  eveningMin: 30,
  startDate: mondayOf(todayKey()),
  proteinTarget: 125,
  restSec: 120,
  schedule: { ...DEFAULT_SCHEDULE },
  trainHour: 18,
  trainMin: 30,
  trainMins: 75,
  calId: null,
  remListId: null,
  health: false,
  waterGoal: 2000,
  waterRemind: false,
  waterFrom: 8,
  waterTo: 22,
  waterEvery: 2,
});

const copyDefaults = (): Record<string, Workout> => JSON.parse(JSON.stringify(WORKOUTS));

/** Kiểm tra buổi tập do người dùng tạo; thiếu hoặc hỏng thì dùng chương trình mặc định */
function cleanWorkouts(raw: unknown): Record<string, Workout> {
  if (!raw || typeof raw !== 'object') return copyDefaults();
  const out: Record<string, Workout> = {};
  for (const [id, w] of Object.entries(raw as Record<string, any>)) {
    if (!w || typeof w !== 'object' || !Array.isArray(w.exercises)) continue;
    const name = String(w.name || 'Buổi tập');
    out[id] = {
      id,
      name,
      short: String(w.short || name.slice(0, 2)).slice(0, 3),
      focus: String(w.focus ?? ''),
      exercises: w.exercises
        .filter((e: any) => e && typeof e.id === 'string')
        .map((e: any): Exercise => ({
          id: e.id,
          name: String(e.name || 'Bài tập'),
          sets: Math.max(1, Math.min(10, Number(e.sets) || 3)),
          repMin: Math.max(1, Number(e.repMin) || 8),
          repMax: Math.max(Number(e.repMin) || 1, Number(e.repMax) || 12),
          ...(e.unit === 'giây' || e.unit === 'phút' ? { unit: e.unit as 'giây' | 'phút' } : {}),
          ...(e.tip ? { tip: String(e.tip) } : {}),
        })),
    };
  }
  return Object.keys(out).length ? out : copyDefaults();
}

/** Tìm bài tập theo id, kể cả bài đã xoá khỏi chương trình (để lịch sử vẫn có tên) */
export function findExercise(workouts: Record<string, Workout>, id: string): Exercise | undefined {
  for (const src of [workouts, WORKOUTS, ...PRESETS.map((p) => p.workouts)]) for (const w of Object.values(src)) {
    const e = w.exercises.find((x) => x.id === id);
    if (e) return e;
  }
}

export const newId = (p: string) => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** Bỏ id buổi không còn tồn tại, thiếu ngày nào thì lấy lịch mặc định */
function cleanSchedule(raw: Record<number, string | null> | undefined, workouts: Record<string, Workout>): Record<number, string | null> {
  const out: Record<number, string | null> = {};
  for (let d = 0; d < 7; d++) {
    const v = raw?.[d];
    const def = DEFAULT_SCHEDULE[d];
    out[d] = v === undefined ? (def && workouts[def] ? def : null) : v && workouts[v] ? v : null;
  }
  return out;
}

const cleanGoal = (g: unknown) => {
  const n = Number(g) || 2000;
  return n < 50 ? n * 250 : n;
};

/** Bản cũ lưu số ly (250 ml): đổi sang nhật ký, đặt giờ 12:00 của ngày đó */
function cleanWater(w: unknown, k: string): WaterEntry[] {
  if (Array.isArray(w))
    return w
      .filter((x) => x && Number.isFinite(Number(x.t)) && Number(x.ml) > 0)
      .map((x) => ({ t: Number(x.t), ml: Number(x.ml) }))
      .sort((a, b) => a.t - b.t);
  const n = Math.max(0, Math.floor(Number(w) || 0));
  const noon = parseKey(k).getTime() + 12 * 3600e3;
  return Array.from({ length: n }, (_, i) => ({ t: noon + i * 60e3, ml: 250 }));
}

const emptyDay = (): DayLog => ({ sets: {}, habits: {}, note: '', checkin: false });

/** Dữ liệu cũ hoặc file nhập có thể thiếu trường: điền mặc định để màn hình không lỗi */
function cleanState(s: Partial<State> | null | undefined): State {
  const days: Record<string, DayLog> = {};
  for (const [k, d] of Object.entries(s?.days && typeof s.days === 'object' ? s.days : {})) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(k) || !d || typeof d !== 'object') continue;
    const sets: Record<string, SetLog[]> = {};
    for (const [id, arr] of Object.entries(d.sets && typeof d.sets === 'object' ? d.sets : {}))
      if (Array.isArray(arr)) sets[id] = arr.filter((x) => x && typeof x === 'object').map((x) => ({ kg: String(x.kg ?? ''), reps: String(x.reps ?? ''), done: !!x.done }));
    days[k] = { ...d, sets, habits: d.habits && typeof d.habits === 'object' ? d.habits : {}, note: typeof d.note === 'string' ? d.note : '', checkin: !!d.checkin, water: cleanWater(d.water, k) };
  }
  const body = (Array.isArray(s?.body) ? s!.body : []).filter((b) => b && typeof b.date === 'string');
  const st = s?.settings && typeof s.settings === 'object' ? s.settings : ({} as Partial<Settings>);
  const workouts = cleanWorkouts(s?.workouts);
  return { days, body, workouts, settings: { ...defaultSettings(), ...st, waterGoal: cleanGoal(st.waterGoal), schedule: cleanSchedule(st.schedule, workouts) } };
}

export function workoutFor(state: State, k: string): string | null {
  const log = state.days[k];
  if (log && log.workout !== undefined) return log.workout;
  // Ngày đã ghi hiệp thì giữ đúng buổi đã tập, để đổi lịch không làm sai lịch sử
  if (log) {
    const logged = Object.keys(log.sets).filter((id) => log.sets[id].some((s) => s.done || s.kg || s.reps));
    if (logged.length) {
      const hit = [...Object.values(state.workouts), ...Object.values(WORKOUTS)].find((w) => w.exercises.some((e) => logged.includes(e.id)));
      if (hit && state.workouts[hit.id]) return hit.id;
    }
  }
  const sch = state.settings.schedule[parseKey(k).getDay()] ?? null;
  return sch && state.workouts[sch] ? sch : null;
}

/** Lần gần nhất trước ngày k đã tập bài exId (có ít nhất 1 set ghi số) */
export function lastSession(state: State, exId: string, before: string): { date: string; sets: SetLog[] } | null {
  const keys = Object.keys(state.days)
    .filter((d) => d < before)
    .sort()
    .reverse();
  for (const d of keys) {
    const s = state.days[d].sets[exId];
    if (s && s.some((x) => x.kg || x.reps)) return { date: d, sets: s };
  }
  return null;
}

/** Gợi ý tăng tạ: lần trước mọi set đều đạt mốc rep cao nhất */
export function shouldProgress(ex: Exercise, sets: SetLog[]): boolean {
  const full = sets.slice(0, ex.sets);
  return full.length >= ex.sets && full.every((s) => Number(s.reps) >= ex.repMax);
}

type Ctx = {
  state: State;
  ready: boolean;
  day: (k: string) => DayLog;
  updateDay: (k: string, fn: (d: DayLog) => DayLog) => void;
  setSettings: (p: Partial<Settings>) => void;
  addBody: (e: BodyEntry) => void;
  removeBody: (date: string) => void;
  resetAll: () => void;
  importAll: (s: State) => void;
  saveWorkout: (w: Workout) => void;
  deleteWorkout: (id: string) => void;
  resetWorkouts: () => void;
  /** Thay toàn bộ buổi tập và lịch tuần bằng một chương trình có sẵn. Số liệu đã tập giữ nguyên */
  applyPreset: (p: Preset) => void;
};

const StoreCtx = createContext<Ctx | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<State>(() => cleanState(null));
  const [ready, setReady] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        if (raw) {
          setState(cleanState(JSON.parse(raw)));
        }
      })
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);

  // Lưu sau 400ms kể từ lần sửa cuối
  useEffect(() => {
    if (!ready) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      AsyncStorage.setItem(KEY, JSON.stringify(state)).catch(() => {});
    }, 400);
  }, [state, ready]);

  const ctx: Ctx = {
    state,
    ready,
    day: (k) => state.days[k] || emptyDay(),
    updateDay: (k, fn) =>
      setState((s) => ({ ...s, days: { ...s.days, [k]: fn(s.days[k] || emptyDay()) } })),
    setSettings: (p) => setState((s) => ({ ...s, settings: { ...s.settings, ...p } })),
    addBody: (e) =>
      setState((s) => ({
        ...s,
        body: [...s.body.filter((b) => b.date !== e.date), e].sort((a, b) => (a.date < b.date ? -1 : 1)),
      })),
    removeBody: (date) => setState((s) => ({ ...s, body: s.body.filter((b) => b.date !== date) })),
    resetAll: () => setState(cleanState(null)),
    importAll: (s) => setState(cleanState(s)),
    saveWorkout: (w) => setState((s) => ({ ...s, workouts: { ...s.workouts, [w.id]: w } })),
    deleteWorkout: (id) =>
      setState((s) => {
        const { [id]: _, ...rest } = s.workouts;
        if (!Object.keys(rest).length) return s;
        const schedule = { ...s.settings.schedule };
        for (const d of Object.keys(schedule)) if (schedule[Number(d)] === id) schedule[Number(d)] = null;
        return { ...s, workouts: rest, settings: { ...s.settings, schedule } };
      }),
    resetWorkouts: () =>
      setState((s) => {
        const workouts = copyDefaults();
        return { ...s, workouts, settings: { ...s.settings, schedule: cleanSchedule(s.settings.schedule, workouts) } };
      }),
    applyPreset: (p) =>
      setState((s) => {
        const workouts: Record<string, Workout> = JSON.parse(JSON.stringify(p.workouts));
        return { ...s, workouts, settings: { ...s.settings, schedule: cleanSchedule(p.schedule, workouts) } };
      }),
  };

  return <StoreCtx.Provider value={ctx}>{children}</StoreCtx.Provider>;
}

export function useStore() {
  const c = useContext(StoreCtx);
  if (!c) throw new Error('useStore outside provider');
  return c;
}
