// Chương trình tập Upper/Lower 4 buổi/tuần
export type Exercise = {
  id: string;
  name: string;
  sets: number;
  repMin: number;
  repMax: number;
  unit?: 'reps' | 'giây' | 'phút';
  tip?: string;
};

export type Workout = {
  id: string;
  name: string;
  short: string;
  focus: string;
  exercises: Exercise[];
};

export const WORKOUTS: Record<string, Workout> = {
  upperA: {
    id: 'upperA',
    name: 'Upper A',
    short: 'UA',
    focus: 'Ngực · Lưng · Tay',
    exercises: [
      { id: 'bench', name: 'Bench press', sets: 4, repMin: 6, repMax: 8, tip: 'Nghỉ 2–3 phút' },
      { id: 'bbrow', name: 'Barbell row', sets: 4, repMin: 8, repMax: 10, tip: 'Lưng thẳng, kéo về rốn' },
      { id: 'incdb', name: 'Incline dumbbell press', sets: 3, repMin: 8, repMax: 12 },
      { id: 'latpd', name: 'Lat pulldown', sets: 3, repMin: 10, repMax: 12 },
      { id: 'latraise', name: 'Lateral raise', sets: 4, repMin: 12, repMax: 20, tip: 'Tạ nhẹ, kiểm soát' },
      { id: 'curl', name: 'Bicep curl', sets: 3, repMin: 10, repMax: 12 },
      { id: 'pushdown', name: 'Triceps pushdown', sets: 3, repMin: 10, repMax: 12 },
    ],
  },
  lowerA: {
    id: 'lowerA',
    name: 'Lower A',
    short: 'LA',
    focus: 'Đùi trước · Đùi sau · Core',
    exercises: [
      { id: 'squat', name: 'Squat', sets: 4, repMin: 6, repMax: 8, tip: 'Nghỉ 2–3 phút' },
      { id: 'rdl', name: 'Romanian deadlift', sets: 3, repMin: 8, repMax: 10 },
      { id: 'legpress', name: 'Leg press', sets: 3, repMin: 10, repMax: 12 },
      { id: 'legcurl', name: 'Leg curl', sets: 3, repMin: 10, repMax: 15 },
      { id: 'calf', name: 'Calf raise', sets: 3, repMin: 12, repMax: 15 },
      { id: 'plank', name: 'Plank', sets: 3, repMin: 30, repMax: 60, unit: 'giây' },
    ],
  },
  upperB: {
    id: 'upperB',
    name: 'Upper B',
    short: 'UB',
    focus: 'Vai · Xô · Tay',
    exercises: [
      { id: 'ohp', name: 'Overhead press', sets: 4, repMin: 6, repMax: 8, tip: 'Nghỉ 2–3 phút' },
      { id: 'pullup', name: 'Pull-up / máy hỗ trợ', sets: 4, repMin: 6, repMax: 10 },
      { id: 'incdb2', name: 'Incline dumbbell press', sets: 3, repMin: 8, repMax: 12 },
      { id: 'cablerow', name: 'Seated cable row', sets: 3, repMin: 10, repMax: 12 },
      { id: 'latraise2', name: 'Lateral raise', sets: 4, repMin: 15, repMax: 20 },
      { id: 'facepull', name: 'Face pull', sets: 3, repMin: 15, repMax: 15, tip: 'Tốt cho dáng ngồi' },
      { id: 'hammer', name: 'Hammer curl', sets: 3, repMin: 10, repMax: 12 },
      { id: 'ohtri', name: 'Overhead triceps ext.', sets: 3, repMin: 10, repMax: 12 },
    ],
  },
  lowerB: {
    id: 'lowerB',
    name: 'Lower B',
    short: 'LB',
    focus: 'Chuỗi sau · Đơn chân · Bụng',
    exercises: [
      { id: 'deadlift', name: 'Deadlift', sets: 3, repMin: 5, repMax: 5, tip: 'Nghỉ 3 phút' },
      { id: 'bss', name: 'Bulgarian split squat', sets: 3, repMin: 8, repMax: 10, tip: 'Mỗi chân' },
      { id: 'legext', name: 'Leg extension', sets: 3, repMin: 12, repMax: 15 },
      { id: 'legcurl2', name: 'Leg curl', sets: 3, repMin: 10, repMax: 15 },
      { id: 'hlr', name: 'Hanging leg raise', sets: 3, repMin: 10, repMax: 15 },
    ],
  },
};

// JS getDay(): 0 = CN, 1 = T2 ...
export const DEFAULT_SCHEDULE: Record<number, string | null> = {
  0: null,
  1: 'upperA',
  2: 'lowerA',
  3: null,
  4: 'upperB',
  5: 'lowerB',
  6: null,
};

export const DAY_LABEL = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

export const HABITS = [
  { id: 'protein', label: 'Đủ protein' },
  { id: 'sleep', label: 'Ngủ ≥ 7 tiếng' },
  { id: 'water', label: 'Uống 2 lít nước' },
  { id: 'move', label: 'Đứng dậy vận động mỗi giờ' },
];

/** Thứ tự hiển thị tuần: T2 ... CN (theo getDay của JS) */
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

/** "T2, T3, T5, T6" từ lịch tập */
export const trainingDaysLabel = (schedule: Record<number, string | null>) => {
  const days = WEEK_ORDER.filter((d) => schedule[d]).map((d) => DAY_LABEL[d]);
  return days.length ? days.join(', ') : 'Chưa chọn ngày tập';
};

export type Preset = {
  id: string;
  name: string;
  desc: string;
  notes: string[];
  workouts: Record<string, Workout>;
  schedule: Record<number, string | null>;
};

const WARM = 'Đi bộ ≥ 10 phút + khởi động kỹ trước khi vào bài';
const TOP = 'Vào thẳng mức tạ làm được 8–12 rep, không chạy tạ tăng dần';

/** Push · Pull · Legs + Upper · Lower, 5 buổi/tuần, 2 ngày nghỉ có thể cardio + bụng */
const PPLUL: Record<string, Workout> = {
  push: {
    id: 'push',
    name: 'Push',
    short: 'PU',
    focus: 'Ngực · Vai · Tay sau',
    exercises: [
      { id: 'p_fly', name: 'Fly machine (ép ngực máy)', sets: 3, repMin: 8, repMax: 10, tip: 'Không có máy thì chống đẩy' },
      { id: 'p_bench', name: 'Bench press', sets: 3, repMin: 8, repMax: 10, tip: TOP },
      { id: 'p_incdb', name: 'Incline dumbbell press', sets: 3, repMin: 8, repMax: 10 },
      { id: 'p_lat', name: 'Lateral raise (bay vai ngang)', sets: 3, repMin: 12, repMax: 20, tip: 'Superset với bay vai trước, tới thất bại' },
      { id: 'p_front', name: 'Front raise (bay vai trước)', sets: 3, repMin: 12, repMax: 20, tip: 'Làm ngay sau bay vai ngang, tới thất bại' },
      { id: 'p_tri', name: 'Cable triceps pushdown', sets: 3, repMin: 8, repMax: 10 },
    ],
  },
  pull: {
    id: 'pull',
    name: 'Pull',
    short: 'PL',
    focus: 'Lưng · Xô · Tay trước',
    exercises: [
      { id: 'l_pullup', name: 'Pull-up / Lat pulldown', sets: 3, repMin: 10, repMax: 10, tip: 'Không kéo được xà thì kéo máy' },
      { id: 'l_csrow', name: 'Chest-supported dumbbell row', sets: 3, repMin: 10, repMax: 10 },
      { id: 'l_cablerow', name: 'Seated cable row', sets: 3, repMin: 10, repMax: 10 },
      { id: 'l_face', name: 'Face pull', sets: 3, repMin: 10, repMax: 10 },
      { id: 'l_bbcurl', name: 'Barbell curl', sets: 3, repMin: 10, repMax: 10 },
      { id: 'l_hammer', name: 'Hammer curl', sets: 3, repMin: 10, repMax: 10, tip: 'Tạ đơn cầm dọc' },
    ],
  },
  legs: {
    id: 'legs',
    name: 'Legs',
    short: 'LE',
    focus: 'Đùi trước · Đùi sau · Bắp chân',
    exercises: [
      { id: 'g_squat', name: 'Squat', sets: 3, repMin: 8, repMax: 10, tip: 'Nghỉ 2–3 phút' },
      { id: 'g_curl', name: 'Leg curl (đùi sau)', sets: 3, repMin: 10, repMax: 12 },
      { id: 'g_ext', name: 'Leg extension (đùi trước)', sets: 3, repMin: 10, repMax: 12 },
      { id: 'g_calf', name: 'Calf raise', sets: 3, repMin: 12, repMax: 15 },
    ],
  },
  upper: {
    id: 'upper',
    name: 'Upper',
    short: 'UP',
    focus: 'Ngực · Vai · Lưng · Tay',
    exercises: [
      { id: 'u_bench', name: 'Bench press', sets: 3, repMin: 8, repMax: 10, tip: 'Đổi sang incline thì thay 2 bài vai bằng superset bay vai ngang + trước' },
      { id: 'u_ohp', name: 'Shoulder press (đẩy vai)', sets: 3, repMin: 8, repMax: 10 },
      { id: 'u_lat', name: 'Lateral raise (bay vai ngang)', sets: 3, repMin: 12, repMax: 15 },
      { id: 'u_row', name: 'Seated cable row', sets: 3, repMin: 10, repMax: 10, tip: 'Hoặc kéo lưng với máy' },
      { id: 'u_face', name: 'Face pull', sets: 3, repMin: 10, repMax: 10, tip: 'Hoặc deadlift' },
      { id: 'u_curl', name: 'Bicep curl', sets: 3, repMin: 10, repMax: 12, tip: 'Bài tay trước bất kỳ' },
      { id: 'u_tri', name: 'Overhead triceps ext.', sets: 3, repMin: 10, repMax: 12, tip: 'Bài tay sau bất kỳ' },
    ],
  },
  lower: {
    id: 'lower',
    name: 'Lower',
    short: 'LO',
    focus: 'Mông · Đùi · Bắp chân',
    exercises: [
      { id: 'w_press', name: 'Leg press', sets: 3, repMin: 10, repMax: 12 },
      { id: 'w_lunge', name: 'Lunges', sets: 3, repMin: 10, repMax: 12, tip: 'Mỗi chân' },
      { id: 'w_sldl', name: 'Stiff-leg deadlift', sets: 3, repMin: 8, repMax: 10, tip: 'Gối hơi chùng, lưng thẳng' },
      { id: 'w_calf', name: 'Calf raise', sets: 3, repMin: 12, repMax: 15 },
    ],
  },
  cardio: {
    id: 'cardio',
    name: 'Cardio + Bụng',
    short: 'CB',
    focus: 'Ngày nghỉ, tập nếu rảnh',
    exercises: [
      { id: 'c_walk', name: 'Đi bộ', sets: 1, repMin: 60, repMax: 60, unit: 'phút' },
      { id: 'c_crunch', name: 'Crunch', sets: 3, repMin: 15, repMax: 20 },
      { id: 'c_legraise', name: 'Leg raise', sets: 3, repMin: 12, repMax: 15 },
      { id: 'c_plank', name: 'Plank', sets: 3, repMin: 30, repMax: 60, unit: 'giây' },
    ],
  },
};

export const PRESETS: Preset[] = [
  {
    id: 'ppl-ul',
    name: 'Push Pull Legs + Upper Lower',
    desc: '5 buổi/tuần, T5 và CN nghỉ hoặc cardio + bụng',
    notes: [WARM, TOP],
    workouts: PPLUL,
    // T2 Push, T3 Pull, T4 Legs, T5 nghỉ, T6 Upper, T7 Lower, CN nghỉ
    schedule: { 0: null, 1: 'push', 2: 'pull', 3: 'legs', 4: null, 5: 'upper', 6: 'lower' },
  },
  {
    id: 'ul4',
    name: 'Upper Lower 4 buổi',
    desc: 'Chương trình mặc định của GymLog',
    notes: [],
    workouts: WORKOUTS,
    schedule: DEFAULT_SCHEDULE,
  },
];
