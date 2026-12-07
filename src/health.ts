// Kết nối Apple Sức khoẻ (HealthKit). Dữ liệu Apple Watch ghi vào Sức khoẻ, GymLog đọc lại để tính chỉ số.
// Thư viện là module native: trong Expo Go không có nên mọi hàm trả về rỗng thay vì làm app lỗi.
import { Platform } from 'react-native';

type HKModule = typeof import('@kingstinct/react-native-healthkit');
let HK: HKModule | null = null;
if (Platform.OS === 'ios') {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    HK = require('@kingstinct/react-native-healthkit') as HKModule;
    if (!HK.isHealthDataAvailable()) HK = null;
  } catch {
    HK = null;
  }
}

export const healthSupported = () => HK !== null;

const HR = 'HKQuantityTypeIdentifierHeartRate' as const;
const RHR = 'HKQuantityTypeIdentifierRestingHeartRate' as const;
const HRV = 'HKQuantityTypeIdentifierHeartRateVariabilitySDNN' as const;
const KCAL = 'HKQuantityTypeIdentifierActiveEnergyBurned' as const;
const STEPS = 'HKQuantityTypeIdentifierStepCount' as const;
const WEIGHT = 'HKQuantityTypeIdentifierBodyMass' as const;
const SLEEP = 'HKCategoryTypeIdentifierSleepAnalysis' as const;
const WORKOUT = 'HKWorkoutTypeIdentifier' as const;

export async function connectHealth(): Promise<{ ok: boolean; msg: string }> {
  if (!HK) return { ok: false, msg: 'Cần bản GymLog cài trên iPhone (không chạy trong Expo Go).' };
  try {
    await HK.requestAuthorization({
      toRead: [HR, RHR, HRV, KCAL, STEPS, WEIGHT, SLEEP, WORKOUT],
      toShare: [WORKOUT, KCAL, WEIGHT],
    });
    return { ok: true, msg: 'Đã kết nối. Nếu không thấy số liệu, vào app Sức khoẻ → Hồ sơ → Ứng dụng → GymLog và bật các mục.' };
  } catch (e) {
    return { ok: false, msg: `Không kết nối được: ${String((e as Error)?.message ?? e)}` };
  }
}

const dayRange = (k: string) => {
  const [y, m, d] = k.split('-').map(Number);
  return { startDate: new Date(y, m - 1, d), endDate: new Date(y, m - 1, d + 1) };
};

export type WatchSession = {
  name: string;
  source: string;
  start: Date;
  end: Date;
  mins: number;
  kcal: number | null;
  hrAvg: number | null;
  hrMax: number | null;
  /** Số phút ở từng vùng nhịp tim (theo % nhịp tim tối đa ước tính) */
  zones: number[] | null;
  strength: boolean;
};

const ACT: Record<number, string> = {
  50: 'Tập sức mạnh',
  20: 'Tập sức mạnh chức năng',
  59: 'Core',
  73: 'Tập kết hợp',
  63: 'HIIT',
  52: 'Đi bộ',
  37: 'Chạy bộ',
  13: 'Đạp xe',
  16: 'Elliptical',
  35: 'Leo thang',
  80: 'Giãn cơ',
  3000: 'Khác',
};
const STRENGTH = new Set([50, 20, 59, 73, 63]);

/** Nhịp tim tối đa ước tính 220 − tuổi, không có tuổi thì lấy 190 */
async function maxHr(): Promise<number> {
  try {
    const dob = await HK!.getDateOfBirthAsync();
    if (dob) return 220 - Math.floor((Date.now() - new Date(dob).getTime()) / 3.15576e10);
  } catch {
    /* chưa cho phép đọc ngày sinh */
  }
  return 190;
}

/** Các buổi tập Apple Watch (hoặc app khác) ghi vào Sức khoẻ trong ngày k */
export async function watchSessions(k: string): Promise<WatchSession[]> {
  if (!HK) return [];
  const range = dayRange(k);
  const ws = await HK.queryWorkoutSamples({ limit: 0, ascending: true, filter: { date: range } });
  const top = await maxHr();
  const out: WatchSession[] = [];
  for (const w of ws) {
    let hrAvg: number | null = null;
    let hrMax: number | null = null;
    let zones: number[] | null = null;
    try {
      const hrs = await HK.queryQuantitySamples(HR, {
        limit: 0,
        ascending: true,
        unit: 'count/min',
        filter: { date: { startDate: w.startDate, endDate: w.endDate } },
      });
      if (hrs.length) {
        const vals = hrs.map((h) => h.quantity);
        hrAvg = Math.round(vals.reduce((a, b) => a + b, 0) / vals.length);
        hrMax = Math.round(Math.max(...vals));
        // Mỗi mẫu tính đến mẫu kế tiếp (tối đa 1 phút)
        zones = [0, 0, 0, 0, 0];
        hrs.forEach((h, i) => {
          const next = hrs[i + 1]?.startDate ?? w.endDate;
          const mins = Math.min(1, (new Date(next).getTime() - new Date(h.startDate).getTime()) / 60e3);
          const pct = h.quantity / top;
          const z = pct < 0.6 ? 0 : pct < 0.7 ? 1 : pct < 0.8 ? 2 : pct < 0.9 ? 3 : 4;
          zones![z] += Math.max(0, mins);
        });
      }
    } catch {
      /* chưa cho phép đọc nhịp tim */
    }
    let kcal = w.totalEnergyBurned?.quantity ?? null;
    if (kcal === null) {
      try {
        const st = await w.getStatistic(KCAL, 'kcal');
        kcal = st?.sumQuantity?.quantity ?? null;
      } catch {
        /* bỏ qua */
      }
    }
    const t = Number(w.workoutActivityType);
    out.push({
      name: ACT[t] ?? 'Buổi tập',
      source: w.sourceRevision?.source?.name ?? '',
      start: new Date(w.startDate),
      end: new Date(w.endDate),
      mins: Math.round((new Date(w.endDate).getTime() - new Date(w.startDate).getTime()) / 60e3),
      kcal: kcal === null ? null : Math.round(kcal),
      hrAvg,
      hrMax,
      zones,
      strength: STRENGTH.has(t),
    });
  }
  return out;
}

/** Ghi buổi tập GymLog vào Sức khoẻ khi không đeo đồng hồ */
export async function saveSession(start: Date, end: Date, title: string, kcal?: number) {
  if (!HK) throw new Error('Chưa kết nối Sức khoẻ');
  await HK.saveWorkoutSample(
    50 as never,
    [],
    start,
    end,
    kcal ? { energyBurned: kcal } : undefined,
    { HKWorkoutBrandName: 'GymLog', GymLogTitle: title } as never,
  );
}

export async function saveWeight(kg: number, date: Date) {
  if (!HK) return;
  await HK.saveQuantitySample(WEIGHT, 'kg', kg, date, date);
}

export type Daily = {
  steps: number | null;
  kcal: number | null;
  rhr: number | null;
  hrv: number | null;
  sleepMins: number | null;
  weight: number | null;
};

const sum = async (id: typeof STEPS | typeof KCAL, unit: string, startDate: Date, endDate: Date) => {
  const r = await HK!.queryStatisticsForQuantity(id, ['cumulativeSum'], { unit, filter: { date: { startDate, endDate } } } as never);
  return r.sumQuantity ? Math.round(r.sumQuantity.quantity) : null;
};

async function latest(id: typeof RHR | typeof HRV | typeof WEIGHT, unit: string) {
  const r = await HK!.queryQuantitySamples(id, { limit: 1, ascending: false, unit } as never);
  return r[0] ? r[0].quantity : null;
}

const safe = async <T,>(p: () => Promise<T>): Promise<T | null> => {
  try {
    return await p();
  } catch {
    return null;
  }
};

/** Số liệu hôm nay + chỉ số hồi phục gần nhất */
export async function dailyStats(): Promise<Daily | null> {
  if (!HK) return null;
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  // Giấc ngủ đêm qua: từ 18h hôm trước tới 12h hôm nay
  const sleepFrom = new Date(start.getTime() - 6 * 3600e3);
  const sleepTo = new Date(start.getTime() + 12 * 3600e3);
  const [steps, kcal, rhr, hrv, weight, sleepMins] = await Promise.all([
    safe(() => sum(STEPS, 'count', start, now)),
    safe(() => sum(KCAL, 'kcal', start, now)),
    safe(() => latest(RHR, 'count/min')),
    safe(() => latest(HRV, 'ms')),
    safe(() => latest(WEIGHT, 'kg')),
    safe(async () => {
      const s = await HK!.queryCategorySamples(SLEEP, { limit: 0, filter: { date: { startDate: sleepFrom, endDate: sleepTo } } } as never);
      // 0 = trên giường, 2 = thức: không tính là ngủ
      const asleep = s.filter((x) => ![0, 2].includes(Number(x.value)));
      const m = asleep.reduce((a, x) => a + (new Date(x.endDate).getTime() - new Date(x.startDate).getTime()) / 60e3, 0);
      return m > 0 ? Math.round(m) : null;
    }),
  ]);
  return {
    steps,
    kcal,
    rhr: rhr === null ? null : Math.round(rhr),
    hrv: hrv === null ? null : Math.round(hrv),
    weight: weight === null ? null : Math.round(weight * 10) / 10,
    sleepMins,
  };
}

/** Nhịp tim lúc nghỉ trung bình mỗi ngày, n ngày gần nhất */
export async function restingTrend(n = 30): Promise<{ date: Date; v: number }[]> {
  if (!HK) return [];
  const end = new Date();
  const start = new Date(end.getFullYear(), end.getMonth(), end.getDate() - n + 1);
  const rows = await safe(() =>
    HK!.queryStatisticsCollectionForQuantity(RHR, ['discreteAverage'], start, { day: 1 } as never, {
      unit: 'count/min',
      filter: { date: { startDate: start, endDate: end } },
    } as never),
  );
  return (rows ?? [])
    .filter((r) => r.averageQuantity && r.startDate)
    .map((r) => ({ date: new Date(r.startDate!), v: Math.round(r.averageQuantity!.quantity) }));
}
