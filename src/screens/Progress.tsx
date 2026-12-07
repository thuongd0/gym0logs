import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Modal, ScrollView, Text, View } from 'react-native';
import { LineChart } from '../chart';
import { Exercise } from '../program';
import { findExercise, parseKey, State, useStore } from '../store';
import { Card, Chip, CircleBtn, FadeIn, IconBubble, Tap, type, usePalette } from '../theme';

type Session = { date: string; top: number; topReps: string; e1rm: number; volume: number; sets: { kg: number; reps: number }[] };
type Metric = 'top' | 'e1rm' | 'volume';

const METRICS: { id: Metric; label: string; unit: string; hint: string }[] = [
  { id: 'top', label: 'Tạ nặng nhất', unit: ' kg', hint: 'Mức tạ cao nhất bạn hoàn thành trong buổi.' },
  { id: 'e1rm', label: '1RM ước tính', unit: ' kg', hint: 'Mức tạ ước tính nâng được 1 lần, tính từ kg và số rep (công thức Epley).' },
  { id: 'volume', label: 'Khối lượng', unit: ' kg', hint: 'Tổng kg × rep của mọi hiệp trong buổi.' },
];

const dm = (k: string) => {
  const d = parseKey(k);
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
};
const r1 = (n: number) => Math.round(n * 10) / 10;
const fmt = (n: number) => r1(n).toLocaleString('vi-VN');

/** Các buổi đã tập một bài, cũ đến mới. Chỉ lấy hiệp đã tick và có kg. */
export function sessionsOf(state: State, exId: string): Session[] {
  return Object.keys(state.days)
    .sort()
    .flatMap((k) => {
      const sets = (state.days[k].sets[exId] || [])
        .filter((s) => s.done && Number(s.kg) > 0)
        .map((s) => ({ kg: Number(s.kg), reps: Number(s.reps) || 0 }));
      if (!sets.length) return [];
      const topSet = sets.reduce((a, b) => (b.kg > a.kg || (b.kg === a.kg && b.reps > a.reps) ? b : a));
      return [
        {
          date: k,
          top: topSet.kg,
          topReps: String(topSet.reps),
          e1rm: Math.max(...sets.map((s) => (s.reps > 1 ? s.kg * (1 + Math.min(s.reps, 12) / 30) : s.kg))),
          volume: sets.reduce((a, s) => a + s.kg * s.reps, 0),
          sets,
        },
      ];
    });
}

/** Danh sách bài có số liệu, mỗi bài kèm sparkline. Bấm để xem chi tiết. */
export function ProgressList() {
  const c = usePalette();
  const { state } = useStore();
  const [openId, setOpenId] = useState<string | null>(null);

  // Bài trong chương trình hiện tại, cộng bài đã xoá nhưng vẫn còn lịch sử
  const ids = new Set<string>(Object.values(state.workouts).flatMap((w) => w.exercises.map((e) => e.id)));
  for (const d of Object.values(state.days)) for (const id of Object.keys(d.sets)) ids.add(id);
  const rows = [...ids]
    .map((id) => ({ ex: findExercise(state.workouts, id), s: sessionsOf(state, id) }))
    .filter((r): r is { ex: Exercise; s: Session[] } => !!r.ex)
    // Cùng tên ở hai buổi (vd. Lateral raise) vẫn là hai dòng riêng vì id khác nhau
    .filter((r) => r.s.length > 0)
    .sort((a, b) => b.s[b.s.length - 1].date.localeCompare(a.s[a.s.length - 1].date));

  if (!rows.length) return null;

  return (
    <Card style={{ marginTop: 8 }}>
      <Text style={[type.h2, { color: c.ink }]}>Tiến bộ từng bài</Text>
      <Text style={[type.small, { color: c.sub, marginBottom: 8 }]}>Bấm một bài để xem biểu đồ chi tiết</Text>
      {rows.map(({ ex, s }) => {
        const first = s[0].top;
        const last = s[s.length - 1].top;
        const diff = r1(last - first);
        return (
          <Tap
            key={ex.id}
            onPress={() => setOpenId(ex.id)}
            scaleTo={0.98}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 }}
          >
            <View style={{ flex: 1 }}>
              <Text style={[type.bodyM, { color: c.ink }]} numberOfLines={1}>
                {ex.name}
              </Text>
              <Text style={[type.small, { color: c.sub }]}>
                {fmt(last)} kg • {s.length} buổi
              </Text>
            </View>
            <View style={{ width: 84 }}>
              {s.length > 1 ? (
                <LineChart compact data={s.map((x) => ({ label: dm(x.date), y: x.top }))} height={34} color={diff < 0 ? c.red : c.green} />
              ) : (
                <Text style={[type.micro, { color: c.sub, textAlign: 'right' }]}>Cần thêm buổi</Text>
              )}
            </View>
            <View
              style={{
                minWidth: 58,
                paddingHorizontal: 10,
                paddingVertical: 6,
                borderRadius: 999,
                alignItems: 'center',
                backgroundColor: diff > 0 ? c.mint : diff < 0 ? c.pink : c.soft,
              }}
            >
              <Text style={[type.smallM, { color: diff > 0 ? c.green : diff < 0 ? c.red : c.sub }]}>
                {diff > 0 ? '+' : ''}
                {fmt(diff)}
              </Text>
            </View>
          </Tap>
        );
      })}
      <ProgressSheet exId={openId} onClose={() => setOpenId(null)} />
    </Card>
  );
}

function ProgressSheet({ exId, onClose }: { exId: string | null; onClose: () => void }) {
  const c = usePalette();
  const { state } = useStore();
  const [metric, setMetric] = useState<Metric>('top');
  const ex = exId ? findExercise(state.workouts, exId) : undefined;
  const s = exId ? sessionsOf(state, exId) : [];
  const m = METRICS.find((x) => x.id === metric)!;
  const values = s.map((x) => x[metric]);
  const best = values.length ? Math.max(...values) : 0;
  const last = values[values.length - 1] ?? 0;
  const first = values[0] ?? 0;
  const pct = first ? Math.round(((last - first) / first) * 100) : 0;

  return (
    <Modal visible={!!exId} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: c.bg }}>
        <View style={{ alignItems: 'center', paddingTop: 10 }}>
          <View style={{ width: 40, height: 5, borderRadius: 3, backgroundColor: c.faint }} />
        </View>
        <ScrollView contentContainerStyle={{ padding: 20, gap: 16, paddingBottom: 60 }} showsVerticalScrollIndicator={false}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <IconBubble icon="trending-up" bg={c.mint} color={c.green} size={52} />
            <View style={{ flex: 1 }}>
              <Text style={[type.small, { color: c.sub }]}>Tiến bộ</Text>
              <Text style={[type.h2, { color: c.ink }]} numberOfLines={2}>
                {ex?.name}
              </Text>
            </View>
            <CircleBtn icon="close" size={44} label="Đóng" onPress={onClose} />
          </View>

          <FadeIn>
            <Text style={[type.body, { color: c.sub }]}>{m.label} gần nhất</Text>
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10 }}>
              <Text style={[type.hero, { color: c.ink, fontSize: 64, lineHeight: 70 }]}>{fmt(last)}</Text>
              <Text style={[type.h2, { color: c.ink, marginBottom: 10 }]}>kg</Text>
            </View>
            {s.length > 1 && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Ionicons name={pct >= 0 ? 'arrow-up' : 'arrow-down'} size={16} color={pct >= 0 ? c.green : c.red} />
                <Text style={[type.bodyM, { color: pct >= 0 ? c.green : c.red }]}>
                  {pct >= 0 ? '+' : ''}
                  {pct}% so với buổi đầu {dm(s[0].date)}
                </Text>
              </View>
            )}
          </FadeIn>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {METRICS.map((x) => (
              <Chip key={x.id} label={x.label} on={metric === x.id} onPress={() => setMetric(x.id)} />
            ))}
          </ScrollView>

          <Card>
            {s.length > 1 ? (
              <LineChart data={s.map((x) => ({ label: dm(x.date), y: x[metric] }))} unit={m.unit} />
            ) : (
              <Text style={[type.body, { color: c.sub }]}>Tập thêm ít nhất một buổi nữa để thấy biểu đồ.</Text>
            )}
            <Text style={[type.micro, { color: c.sub, marginTop: 12 }]}>{m.hint}</Text>
          </Card>

          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Box label="Cao nhất" value={`${fmt(best)} kg`} />
            <Box label="Số buổi" value={`${s.length}`} />
            <Box label="Tổng hiệp" value={`${s.reduce((a, x) => a + x.sets.length, 0)}`} />
          </View>

          <Text style={[type.h2, { color: c.ink, marginTop: 8 }]}>Các buổi</Text>
          {[...s].reverse().map((x) => (
            <View key={x.date} style={{ backgroundColor: c.card, borderRadius: 24, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 14 }}>
              <View style={{ width: 52 }}>
                <Text style={[type.h3, { color: c.ink }]}>{dm(x.date)}</Text>
                <Text style={[type.micro, { color: c.sub }]}>{parseKey(x.date).getFullYear()}</Text>
              </View>
              <Text style={[type.small, { color: c.ink, flex: 1 }]}>{x.sets.map((y) => `${y.kg}×${y.reps}`).join('   ')}</Text>
              {x.top === Math.max(...s.map((y) => y.top)) && <Ionicons name="trophy" size={18} color={c.gold} />}
            </View>
          ))}
        </ScrollView>
      </View>
    </Modal>
  );
}

function Box({ label, value }: { label: string; value: string }) {
  const c = usePalette();
  return (
    <View style={{ flex: 1, backgroundColor: c.card, borderRadius: 24, padding: 14 }}>
      <Text style={[type.h3, { color: c.ink }]}>{value}</Text>
      <Text style={[type.small, { color: c.sub }]}>{label}</Text>
    </View>
  );
}
