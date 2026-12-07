import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { LayoutAnimation, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LineChart } from '../chart';
import { saveWeight } from '../health';
import { HealthSummary } from './HealthCards';
import { BodyEntry, parseKey, todayKey, useStore } from '../store';
import { Card, Chip, CircleBtn, FadeIn, IconBubble, IconName, NumInput, Palette, PillBtn, tick, type, usePalette } from '../theme';

const FIELDS: { key: keyof Omit<BodyEntry, 'date'>; label: string; how: string; unit: string; good: 1 | -1 | 0; icon: IconName }[] = [
  { key: 'weight', label: 'Cân nặng', how: 'Buổi sáng, trước khi ăn', unit: 'kg', good: 0, icon: 'scale-outline' },
  { key: 'chest', label: 'Vòng ngực', how: 'Ngang núm vú', unit: 'cm', good: 1, icon: 'shirt-outline' },
  { key: 'arm', label: 'Bắp tay', how: 'Gồng, chỗ to nhất', unit: 'cm', good: 1, icon: 'fitness-outline' },
  { key: 'waist', label: 'Vòng eo', how: 'Ngang rốn', unit: 'cm', good: -1, icon: 'resize-outline' },
];

const dmy = (k: string) => {
  const d = parseKey(k);
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
};

export default function Body({ onBack }: { onBack?: () => void }) {
  const c = usePalette();
  const insets = useSafeAreaInsets();
  const { state, addBody, removeBody } = useStore();
  const today = todayKey();
  const existing = state.body.find((b) => b.date === today);
  const [form, setForm] = useState<BodyEntry>(existing || { date: today, weight: '', chest: '', arm: '', waist: '' });
  const [saved, setSaved] = useState(false);
  const [metric, setMetric] = useState<keyof Omit<BodyEntry, 'date'>>('weight');

  // Cân nặng: gộp số cân mỗi sáng ở tab Hôm nay với các lần đo; ngày trùng thì lấy lần đo
  const series = (() => {
    const map: Record<string, number> = {};
    if (metric === 'weight')
      for (const [k, d] of Object.entries(state.days)) if (Number(d.weight) > 0) map[k] = Number(d.weight);
    for (const b of state.body) if (Number(b[metric]) > 0) map[b.date] = Number(b[metric]);
    return Object.keys(map)
      .sort()
      .slice(-60)
      .map((k) => ({ label: dmy(k).slice(0, 5), y: map[k] }));
  })();
  const mf = FIELDS.find((f) => f.key === metric)!;

  const first = state.body[0];
  const latest = state.body[state.body.length - 1];
  const lastDate = latest ? parseKey(latest.date) : null;
  const daysSince = lastDate ? Math.floor((parseKey(today).getTime() - lastDate.getTime()) / 864e5) : null;
  const due = daysSince !== null && daysSince >= 28;

  return (
    <ScrollView
      contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 8, gap: 16, paddingBottom: Math.max(insets.bottom, 12) + 110 }}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 12 }}>
        {onBack && <CircleBtn icon="chevron-back" label="Quay lại Cài đặt" size={44} onPress={onBack} />}
        <Text style={[type.h1, { color: c.ink, flex: 1 }]} numberOfLines={1} adjustsFontSizeToFit>Số đo cơ thể</Text>
      </View>
      <Text style={[type.body, { color: c.sub, marginTop: -6 }]}>
        Đo mỗi 4 tuần. Ngực và tay tăng, eo giữ nguyên là đúng hướng.
      </Text>

      {due && (
        <FadeIn>
          <Card tint={c.pink} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16 }}>
            <IconBubble icon="alarm-outline" color={c.red} size={44} />
            <Text style={[type.bodyM, { color: c.ink, flex: 1 }]}>Đã {daysSince} ngày từ lần đo trước. Đến lúc đo lại.</Text>
          </Card>
        </FadeIn>
      )}

      {latest && (
        <Card tint={c.mint} style={{ flexDirection: 'row', paddingVertical: 18, paddingHorizontal: 8 }}>
          {FIELDS.map((f, i) => (
            <View
              key={f.key}
              style={{
                flex: 1,
                alignItems: 'center',
                borderLeftWidth: i ? 1 : 0,
                borderColor: 'rgba(0,0,0,0.08)',
              }}
            >
              <Text style={[type.h2, { color: c.ink }]}>{latest[f.key] || '-'}</Text>
              <Text style={[type.small, { color: c.sub }]}>{f.label === 'Cân nặng' ? 'kg' : f.label.replace('Vòng ', '')}</Text>
            </View>
          ))}
        </Card>
      )}

      {first && latest && first !== latest && (
        <View>
          <Text style={[type.small, { color: c.sub, marginBottom: 10 }]}>Thay đổi từ {dmy(first.date)}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {FIELDS.map((f) => (
              <Delta key={f.key} c={c} label={f.label} unit={f.unit} good={f.good} a={first[f.key]} b={latest[f.key]} />
            ))}
          </View>
        </View>
      )}

      <HealthSummary />

      <Card style={{ marginTop: 8 }}>
        <Text style={[type.h2, { color: c.ink }]}>Biểu đồ</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} style={{ marginTop: 12, marginBottom: 16 }}>
          {FIELDS.map((f) => (
            <Chip key={f.key} label={f.label} on={metric === f.key} tint={c.soft} onPress={() => setMetric(f.key)} />
          ))}
        </ScrollView>
        {series.length > 1 ? (
          <LineChart
            data={series}
            unit={` ${mf.unit}`}
            color={mf.good === -1 ? c.teal : mf.good === 1 ? c.green : c.gold}
          />
        ) : (
          <Text style={[type.body, { color: c.sub }]}>
            Cần ít nhất 2 lần ghi {mf.label.toLowerCase()} để vẽ biểu đồ.
          </Text>
        )}
        <Text style={[type.micro, { color: c.sub, marginTop: 12 }]}>
          {metric === 'weight'
            ? 'Gồm cả cân nặng buổi sáng bạn ghi ở tab Hôm nay.'
            : 'Lấy từ các lần đo bên dưới.'}
        </Text>
      </Card>

      <Card style={{ marginTop: 8 }}>
        <Text style={[type.h2, { color: c.ink }]}>Đo hôm nay</Text>
        <Text style={[type.small, { color: c.sub, marginBottom: 8 }]}>{dmy(today)}. Lưu lại trong ngày sẽ ghi đè số cũ.</Text>
        {FIELDS.map((f) => (
          <View key={f.key} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 8 }}>
            <IconBubble icon={f.icon} bg={c.soft} size={44} />
            <View style={{ flex: 1 }}>
              <Text style={[type.bodyM, { color: c.ink }]}>{f.label}</Text>
              <Text style={[type.micro, { color: c.sub }]}>{f.how}</Text>
            </View>
            <NumInput
              value={form[f.key]}
              onChange={(t) => {
                setSaved(false);
                setForm({ ...form, [f.key]: t });
              }}
              placeholder={latest?.[f.key] || '0'}
              width={84}
            />
            <Text style={[type.small, { color: c.sub, width: 22 }]}>{f.unit}</Text>
          </View>
        ))}
        <PillBtn
          title={saved ? 'Đã lưu' : 'Lưu số đo'}
          icon={saved ? 'checkmark-circle' : 'arrow-forward'}
          kind={saved ? 'light' : 'dark'}
          style={[{ marginTop: 12 }, saved ? { backgroundColor: c.mint } : null]}
          onPress={() => {
            if (FIELDS.some((f) => form[f.key])) {
              tick('success');
              LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
              addBody({ ...form, date: today });
              const kg = parseFloat(String(form.weight).replace(',', '.'));
              if (state.settings.health && kg > 0) saveWeight(kg, new Date()).catch(() => {});
              setSaved(true);
            }
          }}
        />
      </Card>

      {state.body.length > 0 && <Text style={[type.h2, { color: c.ink, marginTop: 12 }]}>Các lần đo</Text>}
      {[...state.body].reverse().map((b) => (
        <View key={b.date} style={{ backgroundColor: c.card, borderRadius: 28, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <IconBubble icon="calendar-outline" bg={c.soft} size={48} />
          <View style={{ flex: 1 }}>
            <Text style={[type.h3, { color: c.ink }]}>{dmy(b.date)}</Text>
            <Text style={[type.small, { color: c.sub }]}>
              {FIELDS.filter((f) => b[f.key])
                .map((f) => `${b[f.key]}${f.unit}`)
                .join(' • ')}
            </Text>
          </View>
          <CircleBtn
            icon="trash-outline"
            size={44}
            bg={c.soft}
            label="Xoá lần đo"
            onPress={() => {
              LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
              removeBody(b.date);
            }}
          />
        </View>
      ))}
    </ScrollView>
  );
}

function Delta({ c, label, unit, good, a, b }: { c: Palette; label: string; unit: string; good: 1 | -1 | 0; a: string; b: string }) {
  if (!a || !b) return null;
  const d = Math.round((Number(b) - Number(a)) * 10) / 10;
  const ok = good === 0 || d === 0 ? null : d * good > 0;
  const bg = ok === null ? c.sky : ok ? c.mint : c.pink;
  const fg = ok === null ? c.ink : ok ? c.green : c.red;
  return (
    <View style={{ backgroundColor: bg, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <Ionicons name={d > 0 ? 'trending-up' : d < 0 ? 'trending-down' : 'remove'} size={16} color={fg} />
      <Text style={[type.smallM, { color: c.ink }]}>
        {label} {d > 0 ? '+' : ''}
        {d}
        {unit}
      </Text>
    </View>
  );
}
