import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { KeyboardAvoidingView, LayoutAnimation, Modal, Platform, ScrollView, Text, TextInput, View } from 'react-native';
import { syncReminders } from '../notify';
import { DAY_LABEL, Exercise, Preset, PRESETS, WEEK_ORDER, Workout } from '../program';
import { newId, useStore } from '../store';
import { Card, Chip, CircleBtn, IconBubble, NumInput, PillBtn, Tap, tick, type, usePalette } from '../theme';

const smooth = () => LayoutAnimation.configureNext(LayoutAnimation.create(220, 'easeInEaseOut', 'opacity'));

/** Gợi ý nhanh: các bài trong các chương trình có sẵn, không trùng tên */
const SUGGEST: Omit<Exercise, 'id'>[] = (() => {
  const seen = new Set<string>();
  const out: Omit<Exercise, 'id'>[] = [];
  for (const w of PRESETS.flatMap((p) => Object.values(p.workouts)))
    for (const { id: _id, ...e } of w.exercises)
      if (!seen.has(e.name)) {
        seen.add(e.name);
        out.push(e);
      }
  return out;
})();

const repText = (e: Exercise) =>
  `${e.sets} hiệp × ${e.repMin === e.repMax ? e.repMin : `${e.repMin}–${e.repMax}`} ${e.unit === 'giây' || e.unit === 'phút' ? e.unit : 'rep'}`;

/** Danh sách buổi tập và trình sửa, mở dạng trang trượt từ dưới lên */
export function WorkoutsSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const c = usePalette();
  const { state, saveWorkout, deleteWorkout, applyPreset } = useStore();
  const [draft, setDraft] = useState<Workout | null>(null);
  const [confirmPreset, setConfirmPreset] = useState<string | null>(null);
  const [presetMsg, setPresetMsg] = useState('');
  const list = Object.values(state.workouts);
  const usedOn = (id: string) => Object.values(state.settings.schedule).filter((x) => x === id).length;

  const close = () => {
    setDraft(null);
    setConfirmPreset(null);
    setPresetMsg('');
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => (draft ? setDraft(null) : close())}>
      <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={{ alignItems: 'center', paddingTop: 10 }}>
          <View style={{ width: 40, height: 5, borderRadius: 3, backgroundColor: c.faint }} />
        </View>
        {draft ? (
          <Editor
            key={draft.id}
            initial={draft}
            isNew={!state.workouts[draft.id]}
            canDelete={list.length > 1 && !!state.workouts[draft.id]}
            onBack={() => setDraft(null)}
            onSave={(w) => {
              saveWorkout(w);
              const workouts = { ...state.workouts, [w.id]: w };
              if (state.settings.remind) syncReminders(state.settings, workouts).catch(() => {});
              tick('success');
              setDraft(null);
            }}
            onDelete={() => {
              deleteWorkout(draft.id);
              setDraft(null);
            }}
          />
        ) : (
          <ScrollView contentContainerStyle={{ padding: 20, gap: 12, paddingBottom: 60 }} showsVerticalScrollIndicator={false}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 8 }}>
              <IconBubble icon="barbell" bg={c.mint} color={c.green} size={52} />
              <View style={{ flex: 1 }}>
                <Text style={[type.small, { color: c.sub }]}>Chương trình của bạn</Text>
                <Text style={[type.h2, { color: c.ink }]}>Buổi tập</Text>
              </View>
              <CircleBtn icon="close" size={44} label="Đóng" onPress={close} />
            </View>

            {list.map((w) => {
              const n = usedOn(w.id);
              return (
                <Tap key={w.id} scaleTo={0.98} onPress={() => setDraft(JSON.parse(JSON.stringify(w)))}>
                  <View style={{ backgroundColor: c.card, borderRadius: 28, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                    <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: c.sel, alignItems: 'center', justifyContent: 'center' }}>
                      <Text style={[type.bodyM, { color: c.onSel }]}>{w.short}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[type.h3, { color: c.ink }]} numberOfLines={1}>
                        {w.name}
                      </Text>
                      <Text style={[type.small, { color: c.sub }]} numberOfLines={1}>
                        {w.exercises.length} bài{w.focus ? ` • ${w.focus}` : ''}
                      </Text>
                      <Text style={[type.micro, { color: n ? c.green : c.sub }]}>{n ? `${n} ngày/tuần trong lịch` : 'Chưa xếp vào lịch'}</Text>
                    </View>
                    <Ionicons name="chevron-forward" size={20} color={c.sub} />
                  </View>
                </Tap>
              );
            })}

            <PillBtn
              title="Tạo buổi tập mới"
              icon="add"
              style={{ marginTop: 4 }}
              onPress={() => setDraft({ id: newId('w'), name: '', short: '', focus: '', exercises: [] })}
            />
            <Text style={[type.h3, { color: c.ink, marginTop: 16 }]}>Chương trình có sẵn</Text>
            <Text style={[type.small, { color: c.sub, marginTop: -6 }]}>
              Nhập một chương trình sẽ thay các buổi tập và lịch tuần hiện tại. Số liệu đã tập vẫn giữ nguyên.
            </Text>
            {presetMsg ? (
              <View style={{ backgroundColor: c.mint, borderRadius: 20, padding: 14 }}>
                <Text style={[type.small, { color: c.green }]}>{presetMsg}</Text>
              </View>
            ) : null}
            {PRESETS.map((p) => (
              <PresetCard
                key={p.id}
                preset={p}
                confirming={confirmPreset === p.id}
                onPress={() => {
                  if (confirmPreset !== p.id) return setConfirmPreset(p.id);
                  smooth();
                  applyPreset(p);
                  if (state.settings.remind) syncReminders({ ...state.settings, schedule: p.schedule }, p.workouts).catch(() => {});
                  tick('success');
                  setConfirmPreset(null);
                  setPresetMsg(
                    `Đã nhập "${p.name}".` +
                      (state.settings.calId || state.settings.remListId ? ' Vào Cài đặt bấm "Cập nhật Lịch" và "Cập nhật Lời nhắc" để iPhone dùng lịch mới.' : ''),
                  );
                }}
              />
            ))}
            <Text style={[type.micro, { color: c.sub, textAlign: 'center' }]}>
              Sửa hay xoá bài không làm mất số liệu các buổi đã tập.
            </Text>
          </ScrollView>
        )}
      </KeyboardAvoidingView>
    </Modal>
  );
}

function PresetCard({ preset, confirming, onPress }: { preset: Preset; confirming: boolean; onPress: () => void }) {
  const c = usePalette();
  return (
    <Card style={{ gap: 10 }}>
      <View>
        <Text style={[type.h3, { color: c.ink }]}>{preset.name}</Text>
        <Text style={[type.small, { color: c.sub }]}>{preset.desc}</Text>
      </View>
      <View style={{ flexDirection: 'row', gap: 4 }}>
        {WEEK_ORDER.map((d) => {
          const w = preset.schedule[d] ? preset.workouts[preset.schedule[d]!] : undefined;
          return (
            <View key={d} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
              <Text style={[type.micro, { color: c.sub }]}>{DAY_LABEL[d]}</Text>
              <View
                style={{
                  width: '100%',
                  height: 34,
                  borderRadius: 12,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: w ? c.sel : c.soft,
                }}
              >
                <Text style={[type.smallM, { color: w ? c.onSel : c.sub }]}>{w ? w.short : 'Nghỉ'}</Text>
              </View>
            </View>
          );
        })}
      </View>
      {Object.values(preset.workouts).map((w) => (
        <Text key={w.id} style={[type.small, { color: c.ink }]} numberOfLines={2}>
          <Text style={type.smallM}>{w.short} {w.name}: </Text>
          <Text style={{ color: c.sub }}>{w.exercises.map((e) => e.name.replace(/ \(.*\)$/, '')).join(', ')}</Text>
        </Text>
      ))}
      {preset.notes.map((n) => (
        <View key={n} style={{ flexDirection: 'row', gap: 6 }}>
          <Ionicons name="information-circle-outline" size={16} color={c.green} />
          <Text style={[type.small, { color: c.sub, flex: 1 }]}>{n}</Text>
        </View>
      ))}
      <PillBtn
        title={confirming ? 'Bấm lần nữa để thay chương trình' : 'Dùng chương trình này'}
        icon={confirming ? 'swap-horizontal' : 'download-outline'}
        kind={confirming ? 'danger' : 'light'}
        style={{ backgroundColor: confirming ? c.red : c.soft }}
        onPress={onPress}
      />
    </Card>
  );
}

function Editor({
  initial,
  isNew,
  canDelete,
  onBack,
  onSave,
  onDelete,
}: {
  initial: Workout;
  isNew: boolean;
  canDelete: boolean;
  onBack: () => void;
  onSave: (w: Workout) => void;
  onDelete: () => void;
}) {
  const c = usePalette();
  const [w, setW] = useState<Workout>(initial);
  const [openId, setOpenId] = useState<string | null>(null);
  const [err, setErr] = useState('');
  const [confirmDel, setConfirmDel] = useState(false);

  const setEx = (id: string, p: Partial<Exercise>) => setW((x) => ({ ...x, exercises: x.exercises.map((e) => (e.id === id ? { ...e, ...p } : e)) }));
  const move = (i: number, d: -1 | 1) =>
    setW((x) => {
      const j = i + d;
      if (j < 0 || j >= x.exercises.length) return x;
      const ex = [...x.exercises];
      [ex[i], ex[j]] = [ex[j], ex[i]];
      smooth();
      return { ...x, exercises: ex };
    });
  const add = (base?: Omit<Exercise, 'id'>) => {
    const e: Exercise = { id: newId('ex'), name: '', sets: 3, repMin: 8, repMax: 12, ...base };
    smooth();
    setW((x) => ({ ...x, exercises: [...x.exercises, e] }));
    setOpenId(base ? null : e.id);
  };

  const save = () => {
    const name = w.name.trim();
    if (!name) return setErr('Đặt tên cho buổi tập nhé.');
    const exercises = w.exercises
      .filter((e) => e.name.trim())
      .map((e) => {
        const lo = Math.max(1, Math.round(Number(e.repMin) || 1));
        const hi = Math.max(lo, Math.round(Number(e.repMax) || lo));
        return { ...e, name: e.name.trim(), tip: e.tip?.trim() || undefined, repMin: lo, repMax: hi };
      });
    if (!exercises.length) return setErr('Thêm ít nhất một bài tập.');
    const short = (w.short.trim() || name.replace(/[^A-Za-zÀ-ỹ0-9]/g, '').slice(0, 2)).toUpperCase().slice(0, 3);
    onSave({ ...w, name, short, focus: w.focus.trim(), exercises });
  };

  return (
    <ScrollView contentContainerStyle={{ padding: 20, gap: 14, paddingBottom: 60 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <CircleBtn icon="chevron-back" size={44} label="Quay lại" onPress={onBack} />
        <Text style={[type.h2, { color: c.ink, flex: 1 }]}>{isNew ? 'Buổi tập mới' : 'Sửa buổi tập'}</Text>
        <Tap onPress={save} style={{ backgroundColor: c.sel, borderRadius: 999, paddingHorizontal: 20, height: 44, justifyContent: 'center' }}>
          <Text style={[type.bodyM, { color: c.onSel }]}>Lưu</Text>
        </Tap>
      </View>

      <Card style={{ gap: 10 }}>
        <Field label="Tên buổi" value={w.name} placeholder="Ví dụ: Push, Full body, Chân mông" onChange={(t) => setW({ ...w, name: t })} />
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ width: 96 }}>
            <Field label="Viết tắt" value={w.short} placeholder="PU" max={3} onChange={(t) => setW({ ...w, short: t.toUpperCase() })} />
          </View>
          <View style={{ flex: 1 }}>
            <Field label="Nhóm cơ" value={w.focus} placeholder="Ngực, vai, tay sau" onChange={(t) => setW({ ...w, focus: t })} />
          </View>
        </View>
        <Text style={[type.micro, { color: c.sub }]}>Viết tắt hiện trong lịch tập tuần, tối đa 3 ký tự.</Text>
      </Card>

      <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginTop: 6 }}>
        <Text style={[type.h2, { color: c.ink }]}>Bài tập</Text>
        <Text style={[type.small, { color: c.sub }]}>{w.exercises.length} bài</Text>
      </View>

      {w.exercises.map((e, i) => {
        const open = openId === e.id;
        return (
          <View key={e.id} style={{ backgroundColor: c.card, borderRadius: 24, padding: 14, gap: 12 }}>
            <Tap
              scaleTo={0.99}
              onPress={() => {
                smooth();
                setOpenId(open ? null : e.id);
              }}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}
            >
              <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: c.soft, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={[type.smallM, { color: c.ink }]}>{i + 1}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[type.bodyM, { color: e.name ? c.ink : c.sub }]} numberOfLines={1}>
                  {e.name || 'Bài chưa đặt tên'}
                </Text>
                <Text style={[type.small, { color: c.sub }]}>{repText(e)}</Text>
              </View>
              <Ionicons name={open ? 'chevron-up' : 'create-outline'} size={20} color={c.sub} />
            </Tap>

            {open && (
              <View style={{ gap: 10 }}>
                <Field label="Tên bài" value={e.name} placeholder="Ví dụ: Bench press" autoFocus={!e.name} onChange={(t) => setEx(e.id, { name: t })} />
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <Text style={[type.small, { color: c.sub, flex: 1 }]}>Số hiệp</Text>
                  <CircleBtn icon="remove" size={40} bg={c.soft} label="Bớt hiệp" onPress={() => setEx(e.id, { sets: Math.max(1, e.sets - 1) })} />
                  <Text style={[type.h3, { color: c.ink, width: 28, textAlign: 'center' }]}>{e.sets}</Text>
                  <CircleBtn icon="add" size={40} bg={c.soft} label="Thêm hiệp" onPress={() => setEx(e.id, { sets: Math.min(10, e.sets + 1) })} />
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Text style={[type.small, { color: c.sub, flex: 1 }]}>{e.unit === 'giây' ? 'Số giây' : e.unit === 'phút' ? 'Số phút' : 'Số rep'}</Text>
                  <NumInput width={64} value={String(e.repMin)} placeholder="8" onChange={(t) => setEx(e.id, { repMin: Number(t) || 0 })} />
                  <Text style={[type.body, { color: c.sub }]}>đến</Text>
                  <NumInput width={64} value={String(e.repMax)} placeholder="12" onChange={(t) => setEx(e.id, { repMax: Number(t) || 0 })} />
                </View>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <Chip label="Rep" on={!e.unit || e.unit === 'reps'} tint={c.soft} style={{ flex: 1 }} onPress={() => setEx(e.id, { unit: undefined })} />
                  <Chip label="Giây" on={e.unit === 'giây'} tint={c.soft} style={{ flex: 1 }} onPress={() => setEx(e.id, { unit: 'giây' })} />
                  <Chip label="Phút" on={e.unit === 'phút'} tint={c.soft} style={{ flex: 1 }} onPress={() => setEx(e.id, { unit: 'phút' })} />
                </View>
                <Field label="Ghi chú" value={e.tip ?? ''} placeholder="Ví dụ: Nghỉ 2 phút, mỗi chân" onChange={(t) => setEx(e.id, { tip: t })} />
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <CircleBtn icon="arrow-up" size={44} bg={c.soft} label="Đưa lên" onPress={() => move(i, -1)} />
                  <CircleBtn icon="arrow-down" size={44} bg={c.soft} label="Đưa xuống" onPress={() => move(i, 1)} />
                  <View style={{ flex: 1 }} />
                  <CircleBtn
                    icon="trash-outline"
                    size={44}
                    bg={c.pink}
                    color={c.red}
                    label="Xoá bài"
                    onPress={() => {
                      smooth();
                      setW((x) => ({ ...x, exercises: x.exercises.filter((y) => y.id !== e.id) }));
                    }}
                  />
                </View>
              </View>
            )}
          </View>
        );
      })}

      <PillBtn title="Thêm bài tập" icon="add" kind="light" style={{ backgroundColor: c.card }} onPress={() => add()} />
      <View>
        <Text style={[type.small, { color: c.sub, marginBottom: 8 }]}>Thêm nhanh</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} style={{ marginHorizontal: -20 }}>
          <View style={{ width: 12 }} />
          {SUGGEST.filter((s) => !w.exercises.some((e) => e.name === s.name)).map((s) => (
            <Chip key={s.name} label={`+ ${s.name}`} on={false} tint={c.card} onPress={() => add(s)} />
          ))}
          <View style={{ width: 12 }} />
        </ScrollView>
      </View>

      {err ? <Text style={[type.bodyM, { color: c.red }]}>{err}</Text> : null}
      <PillBtn title="Lưu buổi tập" icon="checkmark" style={{ marginTop: 6 }} onPress={save} />
      {canDelete && (
        <PillBtn
          title={confirmDel ? 'Bấm lần nữa để xoá' : 'Xoá buổi tập này'}
          kind={confirmDel ? 'danger' : 'light'}
          style={{ backgroundColor: confirmDel ? c.red : c.card }}
          onPress={() => (confirmDel ? onDelete() : setConfirmDel(true))}
        />
      )}
    </ScrollView>
  );
}

function Field({
  label,
  value,
  placeholder,
  onChange,
  max,
  autoFocus,
}: {
  label: string;
  value: string;
  placeholder: string;
  onChange: (t: string) => void;
  max?: number;
  autoFocus?: boolean;
}) {
  const c = usePalette();
  return (
    <View style={{ gap: 6 }}>
      <Text style={[type.micro, { color: c.sub }]}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={c.sub}
        maxLength={max}
        autoFocus={autoFocus}
        returnKeyType="done"
        style={[type.body, { height: 48, borderRadius: 16, backgroundColor: c.soft, paddingHorizontal: 14, color: c.ink }]}
      />
    </View>
  );
}
