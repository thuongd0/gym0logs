import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import type { Workout } from './program';
import type { Settings } from './store';

const supported = Platform.OS !== 'web';

if (supported) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

export async function ensurePermission(): Promise<boolean> {
  if (!supported) return false;
  const cur = await Notifications.getPermissionsAsync();
  if (cur.granted) return true;
  const req = await Notifications.requestPermissionsAsync();
  return req.granted;
}

const TAG = 'gymlog-reminder';

/** Xoá các nhắc nhở cũ rồi đặt lại theo cài đặt */
export async function syncReminders(s: Settings, workouts: Record<string, Workout>): Promise<string> {
  if (!supported) return 'Thông báo chỉ chạy trên iPhone/iPad.';
  const all = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    all
      .filter((n) => (n.content.data as any)?.tag === TAG)
      .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)),
  );
  if (!s.remind && !s.evening) return 'Đã tắt nhắc nhở.';
  if (!(await ensurePermission())) return 'Bạn chưa cho phép thông báo. Vào Cài đặt iPhone → Thông báo để bật.';

  let count = 0;
  if (s.remind) {
    for (const [jsDay, wid] of Object.entries(s.schedule)) {
      const w = wid ? workouts[wid] : undefined;
      if (!w) continue;
      await Notifications.scheduleNotificationAsync({
        content: {
          title: `Hôm nay tập ${w.name} 💪`,
          body: `${w.focus ? `${w.focus.replace(/ · /g, ', ')}. ` : ''}${w.exercises.length} bài. Xách balo đi thôi!`,
          data: { tag: TAG },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
          weekday: Number(jsDay) + 1, // iOS: 1 = Chủ nhật
          hour: s.remindHour,
          minute: s.remindMin,
        },
      });
      count++;
    }
  }
  if (s.evening) {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Check-in cuối ngày',
        body: `Protein đủ ${s.proteinTarget}g chưa? Ghi chú và check-in hôm nay nhé.`,
        data: { tag: TAG },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: s.eveningHour,
        minute: s.eveningMin,
      },
    });
    count++;
  }
  return `Đã đặt ${count} lịch nhắc.`;
}

/** Hẹn giờ nghỉ giữa hiệp: báo khi hết giờ kể cả khi tắt màn hình */
export async function scheduleRest(seconds: number): Promise<string | null> {
  if (!supported) return null;
  if (!(await ensurePermission())) return null;
  return Notifications.scheduleNotificationAsync({
    content: { title: 'Hết giờ nghỉ ⏱', body: 'Vào hiệp tiếp theo!', data: { tag: 'rest' } },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds },
  });
}

export async function cancelRest(id: string | null) {
  if (supported && id) await Notifications.cancelScheduledNotificationAsync(id);
}

const WATER = 'gymlog-water';

/** Nhắc uống nước mỗi vài tiếng trong khung giờ đã chọn, lặp hằng ngày */
export async function syncWater(s: Settings): Promise<string> {
  if (!supported) return 'Thông báo chỉ chạy trên iPhone/iPad.';
  const all = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    all
      .filter((n) => (n.content.data as any)?.tag === WATER)
      .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)),
  );
  if (!s.waterRemind) return 'Đã tắt nhắc uống nước.';
  if (!(await ensurePermission())) return 'Bạn chưa cho phép thông báo. Vào Cài đặt iPhone → Thông báo để bật.';
  let count = 0;
  for (let h = s.waterFrom; h <= s.waterTo; h += Math.max(1, s.waterEvery)) {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Uống nước 💧',
        body: `Một ly 250 ml nhé. Mục tiêu hôm nay ${(s.waterGoal / 1000).toLocaleString('vi-VN')} lít.`,
        data: { tag: WATER },
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: h, minute: 0 },
    });
    count++;
  }
  return `Sẽ nhắc ${count} lần/ngày, ${s.waterFrom}h đến ${s.waterTo}h.`;
}
