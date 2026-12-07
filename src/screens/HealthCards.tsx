import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, AppState, Text, View } from 'react-native';
import { LineChart } from '../chart';
import { Daily, dailyStats, restingTrend, saveSession, WatchSession, watchSessions } from '../health';
import { parseKey, todayKey, useStore } from '../store';
import { Card, CircleBtn, IconBubble, IconName, PillBtn, tick, type, usePalette } from '../theme';

const hm = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
const ZONE = ['Nhẹ', 'Đốt mỡ', 'Hiếu khí', 'Ngưỡng', 'Tối đa'];

/** Tải lại khi đổi ngày và khi quay lại app (vừa tập xong trên đồng hồ) */
function useLoad<T>(fn: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(false);
  const load = useCallback(() => {
    setLoading(true);
    fn()
      .then(setData)
      .catch(() => setData(null))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(() => {
    load();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && load());
    return () => sub.remove();
  }, [load]);
  return { data, loading, load };
}

/** Thẻ Apple Watch ở tab Hôm nay: chỉ số của buổi tập đồng hồ đã ghi trong ngày */
export function WatchCard({ date, setsDone, title, bare }: { date: string; setsDone: number; title: string | null; bare?: boolean }) {
  const c = usePalette();
  const { state } = useStore();
  const on = state.settings.health;
  const { data, loading, load } = useLoad<WatchSession[]>(() => (on ? watchSessions(date) : Promise.resolve([])), [date, on]);
  const [msg, setMsg] = useState('');
  if (!on) return null;

  const list = data ?? [];
  const canSave = !list.length && setsDone > 0 && date <= todayKey();

  const save = async () => {
    const mins = state.settings.trainMins;
    let end = new Date();
    if (date !== todayKey()) {
      end = parseKey(date);
      end.setHours(state.settings.trainHour, state.settings.trainMin + mins);
    }
    const start = new Date(end.getTime() - mins * 60e3);
    try {
      await saveSession(start, end, title ?? 'GymLog');
      tick('success');
      setMsg(`Đã ghi buổi ${mins} phút (${hm(start)} đến ${hm(end)}) vào Sức khoẻ.`);
      load();
    } catch (e) {
      setMsg(`Không ghi được: ${String((e as Error)?.message ?? e)}`);
    }
  };

  const Wrap = bare ? View : Card;
  return (
    <Wrap style={bare ? { gap: 12 } : { marginTop: 8, gap: 12 }}>
      {bare ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text style={[type.small, { color: c.sub }]}>Từ app Sức khoẻ</Text>
          {loading ? <ActivityIndicator color={c.sub} /> : <CircleBtn icon="refresh" size={36} bg={c.soft} label="Tải lại" onPress={load} />}
        </View>
      ) : (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <IconBubble icon="watch-outline" bg={c.pink} color={c.red} size={44} />
          <View style={{ flex: 1 }}>
            <Text style={[type.h2, { color: c.ink }]}>Apple Watch</Text>
            <Text style={[type.small, { color: c.sub }]}>Từ app Sức khoẻ</Text>
          </View>
          {loading ? <ActivityIndicator color={c.sub} /> : <CircleBtn icon="refresh" size={40} bg={c.soft} label="Tải lại" onPress={load} />}
        </View>
      )}

      {list.length === 0 && !loading ? (
        <Text style={[type.small, { color: c.sub }]}>
          Chưa có buổi tập nào trong ngày. Khi tập, mở app Bài tập trên đồng hồ, chọn Tập sức mạnh truyền thống, tập xong bấm Kết thúc rồi quay lại đây.
        </Text>
      ) : null}

      {list.map((w, i) => (
        <SessionView key={i} w={w} />
      ))}

      {canSave ? <PillBtn title="Ghi buổi này vào Sức khoẻ" icon="heart" kind="light" style={{ backgroundColor: c.soft }} onPress={save} /> : null}
      {msg ? <Text style={[type.small, { color: c.green }]}>{msg}</Text> : null}
    </Wrap>
  );
}

function SessionView({ w }: { w: WatchSession }) {
  const c = usePalette();
  const total = w.zones ? w.zones.reduce((a, b) => a + b, 0) : 0;
  const colors = [c.sub, c.teal, c.green, c.gold, c.red];
  return (
    <View style={{ gap: 10 }}>
      <Text style={[type.smallM, { color: c.ink }]}>
        {w.name} • {hm(w.start)} đến {hm(w.end)}
        {w.source ? <Text style={{ color: c.sub }}> • {w.source}</Text> : null}
      </Text>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Metric icon="time-outline" label="Thời gian" value={`${w.mins}`} unit="phút" />
        <Metric icon="flame-outline" label="Calo" value={w.kcal === null ? '-' : `${w.kcal}`} unit="kcal" />
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Metric icon="heart-outline" label="Nhịp tim TB" value={w.hrAvg === null ? '-' : `${w.hrAvg}`} unit="bpm" />
        <Metric icon="pulse-outline" label="Cao nhất" value={w.hrMax === null ? '-' : `${w.hrMax}`} unit="bpm" />
      </View>
      {w.zones && total > 0 ? (
        <View style={{ gap: 6 }}>
          <Text style={[type.micro, { color: c.sub }]}>Vùng nhịp tim</Text>
          <View style={{ flexDirection: 'row', height: 10, borderRadius: 5, overflow: 'hidden', backgroundColor: c.soft }}>
            {w.zones.map((z, i) => (z > 0 ? <View key={i} style={{ flex: z, backgroundColor: colors[i] }} /> : null))}
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, rowGap: 4 }}>
            {w.zones.map((z, i) =>
              z >= 0.5 ? (
                <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colors[i] }} />
                  <Text style={[type.micro, { color: c.sub }]}>
                    {ZONE[i]} {Math.round(z)}p
                  </Text>
                </View>
              ) : null,
            )}
          </View>
        </View>
      ) : null}
    </View>
  );
}

function Metric({ icon, label, value, unit }: { icon: IconName; label: string; value: string; unit: string; tone?: string }) {
  const c = usePalette();
  return (
    <View style={{ flex: 1, backgroundColor: c.soft, borderRadius: 20, padding: 12, gap: 2 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
        <Ionicons name={icon} size={14} color={c.sub} />
        <Text style={[type.micro, { color: c.sub }]}>{label}</Text>
      </View>
      <Text style={[type.h2, { color: c.ink }]}>
        {value} <Text style={[type.small, { color: c.sub }]}>{unit}</Text>
      </Text>
    </View>
  );
}

const sleepText = (m: number | null) => (m === null ? '-' : `${Math.floor(m / 60)}g${String(m % 60).padStart(2, '0')}`);

/** Thẻ Sức khoẻ ở tab Số đo: hoạt động hôm nay và chỉ số hồi phục */
export function HealthSummary() {
  const c = usePalette();
  const { state } = useStore();
  const on = state.settings.health;
  const daily = useLoad<Daily | null>(() => (on ? dailyStats() : Promise.resolve(null)), [on]);
  const trend = useLoad(() => (on ? restingTrend(30) : Promise.resolve([])), [on]);
  if (!on) return null;
  const d = daily.data;
  const t = trend.data ?? [];
  const delta = t.length > 7 ? t[t.length - 1].v - Math.round(t.slice(0, 7).reduce((a, x) => a + x.v, 0) / 7) : null;

  return (
    <Card style={{ marginTop: 8, gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <IconBubble icon="heart" bg={c.pink} color={c.red} size={44} />
        <View style={{ flex: 1 }}>
          <Text style={[type.h2, { color: c.ink }]}>Sức khoẻ</Text>
          <Text style={[type.small, { color: c.sub }]}>Hôm nay và đêm qua</Text>
        </View>
        {daily.loading ? <ActivityIndicator color={c.sub} /> : null}
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Metric icon="footsteps-outline" label="Bước chân" value={d?.steps == null ? '-' : d.steps.toLocaleString('vi-VN')} unit="" />
        <Metric icon="flame-outline" label="Calo vận động" value={d?.kcal == null ? '-' : `${d.kcal}`} unit="kcal" />
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Metric icon="moon-outline" label="Giấc ngủ" value={sleepText(d?.sleepMins ?? null)} unit="" />
        <Metric icon="scale-outline" label="Cân nặng" value={d?.weight == null ? '-' : `${d.weight}`} unit="kg" />
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Metric icon="heart-outline" label="Nhịp tim nghỉ" value={d?.rhr == null ? '-' : `${d.rhr}`} unit="bpm" />
        <Metric icon="pulse-outline" label="HRV" value={d?.hrv == null ? '-' : `${d.hrv}`} unit="ms" />
      </View>
      {t.length > 1 ? (
        <View style={{ gap: 6 }}>
          <Text style={[type.smallM, { color: c.ink }]}>Nhịp tim lúc nghỉ, 30 ngày</Text>
          <LineChart data={t.map((x) => ({ label: `${x.date.getDate()}/${x.date.getMonth() + 1}`, y: x.v }))} unit=" bpm" color={c.red} height={140} />
          {delta !== null ? (
            <Text style={[type.micro, { color: c.sub }]}>
              {delta < 0
                ? `Thấp hơn tuần đầu ${-delta} bpm: tim khoẻ lên.`
                : delta > 3
                  ? `Cao hơn tuần đầu ${delta} bpm: có thể đang mệt, thiếu ngủ hoặc tập quá sức.`
                  : 'Ổn định so với tuần đầu.'}
            </Text>
          ) : null}
        </View>
      ) : null}
      {d && d.sleepMins !== null && d.sleepMins < 360 ? (
        <Text style={[type.small, { color: c.red }]}>Ngủ dưới 6 tiếng: hôm nay nên giữ mức tạ, đừng cố tăng.</Text>
      ) : null}
    </Card>
  );
}
