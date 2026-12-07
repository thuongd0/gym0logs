import * as Cal from 'expo-calendar/legacy';
import { Platform } from 'react-native';
import { DAY_LABEL, Exercise, Workout } from './program';
import type { Settings } from './store';

const NAME = 'GymLog';
const COLOR = '#3E9A1E';
export const calendarSupported = Platform.OS === 'ios';

const reps = (e: Exercise) => `${e.sets} × ${e.repMin === e.repMax ? e.repMin : `${e.repMin}–${e.repMax}`}${e.unit === 'giây' || e.unit === 'phút' ? ` ${e.unit}` : ''}`;
const notesOf = (w: Workout) =>
  [w.focus, '', ...w.exercises.map((e) => `• ${e.name}: ${reps(e)}${e.tip ? ` (${e.tip})` : ''}`)].filter((x, i) => i > 0 || x).join('\n');

/** Lần tới của thứ `jsDay` lúc h:m, tính cả hôm nay */
function nextAt(jsDay: number, h: number, m: number) {
  const d = new Date();
  d.setHours(h, m, 0, 0);
  d.setDate(d.getDate() + ((jsDay - d.getDay() + 7) % 7));
  return d;
}

const trainingDays = (s: Settings, workouts: Record<string, Workout>) =>
  Object.entries(s.schedule)
    .map(([d, id]) => ({ day: Number(d), w: id ? workouts[id] : undefined }))
    .filter((x): x is { day: number; w: Workout } => !!x.w);

async function dropList(id: string | null) {
  if (!id) return;
  try {
    await Cal.deleteCalendarAsync(id);
  } catch {
    // Người dùng đã tự xoá trong app Lịch, bỏ qua
  }
}

/** Tạo lịch "GymLog" mới (xoá bản cũ nếu có) rồi thêm mỗi ngày tập một sự kiện lặp hằng tuần */
export async function syncCalendar(s: Settings, workouts: Record<string, Workout>): Promise<{ id: string | null; msg: string }> {
  if (!calendarSupported) return { id: s.calId, msg: 'Chỉ dùng được trên iPhone.' };
  const perm = await Cal.requestCalendarPermissionsAsync();
  if (!perm.granted) return { id: s.calId, msg: 'Bạn chưa cho phép truy cập Lịch. Vào Cài đặt iPhone → GymLog → Lịch để bật.' };

  const days = trainingDays(s, workouts);
  await dropList(s.calId);
  if (!days.length) return { id: null, msg: 'Lịch tập chưa có ngày nào nên chưa thêm gì.' };

  const def = await Cal.getDefaultCalendarAsync();
  const id = await Cal.createCalendarAsync({
    title: NAME,
    name: NAME,
    color: COLOR,
    entityType: Cal.EntityTypes.EVENT,
    sourceId: def.source.id,
    source: def.source,
    ownerAccount: 'personal',
    accessLevel: Cal.CalendarAccessLevel.OWNER,
  });
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  for (const { day, w } of days) {
    const start = nextAt(day, s.trainHour, s.trainMin);
    await Cal.createEventAsync(id, {
      title: `🏋️ ${w.name}`,
      notes: notesOf(w),
      startDate: start,
      endDate: new Date(start.getTime() + s.trainMins * 60e3),
      timeZone: tz,
      alarms: [{ relativeOffset: -30 }],
      recurrenceRule: { frequency: Cal.Frequency.WEEKLY },
    });
  }
  return { id, msg: `Đã thêm ${days.length} buổi/tuần vào lịch "${NAME}" (${days.map((d) => DAY_LABEL[d.day]).join(', ')}). Báo trước 30 phút.` };
}

/** Tạo danh sách "GymLog" trong Lời nhắc, mỗi ngày tập một lời nhắc lặp hằng tuần */
export async function syncReminderList(s: Settings, workouts: Record<string, Workout>): Promise<{ id: string | null; msg: string }> {
  if (!calendarSupported) return { id: s.remListId, msg: 'Chỉ dùng được trên iPhone.' };
  const perm = await Cal.requestRemindersPermissionsAsync();
  if (!perm.granted) return { id: s.remListId, msg: 'Bạn chưa cho phép truy cập Lời nhắc. Vào Cài đặt iPhone → GymLog → Lời nhắc để bật.' };

  const days = trainingDays(s, workouts);
  await dropList(s.remListId);
  if (!days.length) return { id: null, msg: 'Lịch tập chưa có ngày nào nên chưa thêm gì.' };

  const lists = await Cal.getCalendarsAsync(Cal.EntityTypes.REMINDER);
  const src = lists.find((l) => l.allowsModifications)?.source ?? lists[0]?.source;
  if (!src) return { id: null, msg: 'Không tìm thấy tài khoản Lời nhắc trên máy. Mở app Lời nhắc một lần rồi thử lại.' };
  const id = await Cal.createCalendarAsync({
    title: NAME,
    name: NAME,
    color: COLOR,
    entityType: Cal.EntityTypes.REMINDER,
    sourceId: src.id,
    source: src,
  });
  for (const { day, w } of days) {
    const due = nextAt(day, s.trainHour, s.trainMin);
    await Cal.createReminderAsync(id, {
      title: `Tập ${w.name}`,
      notes: notesOf(w),
      startDate: due,
      dueDate: due,
      alarms: [{ relativeOffset: 0 }],
      recurrenceRule: { frequency: Cal.Frequency.WEEKLY },
    });
  }
  return { id, msg: `Đã thêm ${days.length} lời nhắc hằng tuần vào danh sách "${NAME}".` };
}

export async function removeFromCalendar(id: string | null) {
  await dropList(id);
}
