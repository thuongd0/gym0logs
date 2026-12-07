import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ProgressList } from './Progress';
import { addDays, keyOf, mondayOf, parseKey, todayKey, useStore, workoutFor } from '../store';
import { Bar, Card, CircleBtn, FadeIn, IconBubble, Tap, type, useCountUp, usePalette } from '../theme';

const dmy = (k: string) => {
  const d = parseKey(k);
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
};
const DOW = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

export default function History({ open }: { open: (k: string) => void }) {
  const c = usePalette();
  const insets = useSafeAreaInsets();
  const { state } = useStore();
  const today = todayKey();

  const trained = (k: string) => {
    const d = state.days[k];
    if (!d || !workoutFor(state, k)) return false;
    return d.checkin || Object.values(d.sets).some((s) => s.some((x) => x.done));
  };

  const mon = mondayOf(today);
  const thisWeek = Array.from({ length: 7 }, (_, i) => addDays(mon, i)).filter(trained).length;
  const total = Object.keys(state.days).filter(trained).length;
  const target = Math.max(1, Object.values(state.settings.schedule).filter(Boolean).length);

  // Chuỗi tuần liên tiếp đạt ≥ 3 buổi (tính cả tuần này nếu đã đạt)
  let streak = 0;
  for (let w = thisWeek >= 3 ? 0 : 1; w < 104; w++) {
    const m = addDays(mon, -7 * w);
    const n = Array.from({ length: 7 }, (_, i) => addDays(m, i)).filter(trained).length;
    if (n >= 3) streak++;
    else break;
  }
  const streakAnim = useCountUp(streak);

  // Kỷ lục: kg cao nhất mỗi bài
  const best: Record<string, { kg: number; reps: string; date: string }> = {};
  for (const [k, d] of Object.entries(state.days)) {
    for (const [ex, sets] of Object.entries(d.sets)) {
      for (const s of sets) {
        const kg = Number(s.kg);
        if (s.done && kg > 0 && (!best[ex] || kg > best[ex].kg)) best[ex] = { kg, reps: s.reps, date: k };
      }
    }
  }

  const logged = Object.keys(state.days)
    .filter((k) => {
      const d = state.days[k];
      return trained(k) || d.note || Object.values(d.habits).some(Boolean);
    })
    .sort()
    .reverse()
    .slice(0, 60);

  return (
    <ScrollView
      contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 8, gap: 16, paddingBottom: Math.max(insets.bottom, 12) + 110 }}
      showsVerticalScrollIndicator={false}
    >
      <Text style={[type.h1, { color: c.ink, marginTop: 12 }]} numberOfLines={1} adjustsFontSizeToFit>Lịch sử tập luyện</Text>

      <View style={{ marginTop: 4 }}>
        <Text style={[type.body, { color: c.sub }]}>Chuỗi tuần tập đủ 3 buổi</Text>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 12 }}>
          <Text style={[type.hero, { color: c.ink }]}>{Math.round(streakAnim)}</Text>
          <Text style={[type.h2, { color: c.ink, marginBottom: 14 }]}>tuần liên tiếp</Text>
        </View>
        <Text style={[type.body, { color: c.sub, marginBottom: 12 }]}>Tuần này {thisWeek}/{target} buổi</Text>
        <Bar value={thisWeek / target} color={c.green} track={c.card} height={14} />
      </View>

      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Mini label="Tuần này" value={`${thisWeek}`} of={`/${target}`} icon="flame" color={c.red} />
        <Mini label="Tổng buổi" value={`${total}`} of="" icon="barbell" color={c.teal} />
        <Mini label="Kỷ lục" value={`${Object.keys(best).length}`} of=" bài" icon="trophy" color={c.gold} />
      </View>

      <MonthCalendar trained={trained} open={open} />

      <ProgressList />

      <Text style={[type.h2, { color: c.ink, marginTop: 12 }]}>Các ngày đã ghi</Text>
      {logged.length === 0 ? (
        <Card tint={c.mint} style={{ gap: 10 }}>
          <IconBubble icon="calendar-outline" color={c.green} />
          <Text style={[type.h3, { color: c.ink }]}>Chưa có buổi nào</Text>
          <Text style={[type.body, { color: c.ink }]}>Tập xong, tick từng hiệp hoặc bấm Check-in. Lịch sử sẽ hiện ở đây.</Text>
        </Card>
      ) : (
        logged.map((k, idx) => {
          const d = state.days[k];
          const wid = workoutFor(state, k);
          const w = wid ? state.workouts[wid] ?? null : null;
          const done = Object.values(d.sets).reduce((a, s) => a + s.filter((x) => x.done).length, 0);
          const habits = Object.values(d.habits).filter(Boolean).length;
          return (
            <FadeIn key={k} delay={Math.min(idx, 8) * 40}>
              <Tap onPress={() => open(k)} scaleTo={0.98} style={{ backgroundColor: c.card, borderRadius: 28, padding: 16 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                  <View
                    style={{
                      width: 56,
                      height: 56,
                      borderRadius: 28,
                      backgroundColor: d.checkin ? c.mint : c.soft,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Text style={[type.h3, { color: c.ink, lineHeight: 20 }]}>{parseKey(k).getDate()}</Text>
                    <Text style={[type.micro, { color: c.sub }]}>{DOW[parseKey(k).getDay()]}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[type.h3, { color: c.ink }]}>{w ? w.name : 'Ngày nghỉ'}</Text>
                    <Text style={[type.small, { color: c.sub }]}>
                      {w ? `${done} hiệp • ` : ''}
                      {habits} thói quen{d.weight ? ` • ${d.weight}kg` : ''}
                    </Text>
                  </View>
                  {d.checkin ? (
                    <Ionicons name="checkmark-circle" size={26} color={c.green} />
                  ) : (
                    <Ionicons name="chevron-forward" size={20} color={c.sub} />
                  )}
                </View>
                {d.note ? (
                  <Text numberOfLines={2} style={[type.small, { color: c.sub, marginTop: 12, marginLeft: 70 }]}>
                    {d.note}
                  </Text>
                ) : null}
              </Tap>
            </FadeIn>
          );
        })
      )}
    </ScrollView>
  );
}

function Mini({
  label,
  value,
  of,
  icon,
  color,
}: {
  label: string;
  value: string;
  of: string;
  icon: React.ComponentProps<typeof Ionicons>['name'];
  color: string;
}) {
  const c = usePalette();
  return (
    <View style={{ flex: 1, backgroundColor: c.card, borderRadius: 24, padding: 14, gap: 10 }}>
      <Ionicons name={icon} size={20} color={color} />
      <View>
        <Text>
          <Text style={[type.h2, { color: c.ink }]}>{value}</Text>
          <Text style={[type.small, { color: c.sub }]}>{of}</Text>
        </Text>
        <Text style={[type.small, { color: c.sub }]}>{label}</Text>
      </View>
    </View>
  );
}

const MONTHS = ['Tháng 1', 'Tháng 2', 'Tháng 3', 'Tháng 4', 'Tháng 5', 'Tháng 6', 'Tháng 7', 'Tháng 8', 'Tháng 9', 'Tháng 10', 'Tháng 11', 'Tháng 12'];

function MonthCalendar({ trained, open }: { trained: (k: string) => boolean; open: (k: string) => void }) {
  const c = usePalette();
  const { state } = useStore();
  const today = todayKey();
  const [month, setMonth] = useState(() => {
    const d = parseKey(today);
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });

  // Chỉ tính "bỏ lỡ" từ ngày bắt đầu dùng app trở đi
  const firstUse = [state.settings.startDate, ...Object.keys(state.days)].sort()[0];

  const first = keyOf(month);
  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const lead = (month.getDay() + 6) % 7; // số ô trống trước ngày 1 (tuần bắt đầu T2)
  const cells: (string | null)[] = [
    ...Array.from({ length: lead }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => addDays(first, i)),
  ];
  while (cells.length % 7) cells.push(null);

  let done = 0;
  let missed = 0;
  let planned = 0;
  const status = (k: string) => {
    const wk = workoutFor(state, k);
    if (trained(k)) return 'done';
    if (!wk) return 'rest';
    if (k < today && k >= firstUse) return 'missed';
    if (k >= today) return 'planned';
    return 'rest';
  };
  cells.forEach((k) => {
    if (!k) return;
    const st = status(k);
    if (st === 'done') done++;
    else if (st === 'missed') missed++;
    else if (st === 'planned') planned++;
  });

  const shift = (n: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + n, 1));

  return (
    <Card style={{ marginTop: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <View style={{ flex: 1 }}>
          <Text style={[type.h2, { color: c.ink }]}>
            {MONTHS[month.getMonth()]}
            <Text style={[type.h2, { color: c.sub }]}> {month.getFullYear()}</Text>
          </Text>
        </View>
        <CircleBtn icon="chevron-back" size={40} bg={c.soft} label="Tháng trước" onPress={() => shift(-1)} />
        <CircleBtn icon="chevron-forward" size={40} bg={c.soft} label="Tháng sau" onPress={() => shift(1)} />
      </View>

      <View style={{ flexDirection: 'row', marginTop: 16 }}>
        {['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map((d) => (
          <Text key={d} style={[type.micro, { color: c.sub, width: `${100 / 7}%`, textAlign: 'center' }]}>
            {d}
          </Text>
        ))}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 6 }}>
        {cells.map((k, i) => {
          if (!k) return <View key={`e${i}`} style={{ width: `${100 / 7}%`, height: 46 }} />;
          const st = status(k);
          const isToday = k === today;
          const bg = st === 'done' ? c.green : st === 'missed' ? c.pink : isToday ? c.sel : st === 'planned' ? c.soft : 'transparent';
          const fg = st === 'done' ? '#FFFFFF' : st === 'missed' ? c.red : isToday ? c.onSel : st === 'rest' ? c.sub : c.ink;
          return (
            <Tap key={k} onPress={() => open(k)} scaleTo={0.85} style={{ width: `${100 / 7}%`, height: 46, alignItems: 'center', justifyContent: 'center' }}>
              <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={[st === 'rest' ? type.small : type.smallM, { color: fg }]}>{parseKey(k).getDate()}</Text>
              </View>
            </Tap>
          );
        })}
      </View>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14, marginTop: 14 }}>
        <Legend color={c.green} label={`${done} đã tập`} />
        <Legend color={c.pink} label={`${missed} bỏ lỡ`} />
        <Legend color={c.soft} label={`${planned} sắp tới`} />
      </View>
      <Text style={[type.micro, { color: c.sub, marginTop: 8 }]}>Bấm một ngày để mở và ghi lại buổi tập đó.</Text>
    </Card>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  const c = usePalette();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: color }} />
      <Text style={[type.small, { color: c.ink }]}>{label}</Text>
    </View>
  );
}
