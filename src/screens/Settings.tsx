import React, { useState } from 'react';
import { LayoutAnimation, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { exportBackup, Picked, pickBackup } from '../backup';
import { syncReminders } from '../notify';
import { removeFromCalendar, syncCalendar, syncReminderList, calendarSupported } from '../calendar';
import { DAY_LABEL, trainingDaysLabel, WEEK_ORDER } from '../program';
import { WorkoutsSheet } from './Workouts';
import Body from './Body';
import { Ionicons } from '@expo/vector-icons';
import { connectHealth, healthSupported } from '../health';
import { mondayOf, parseKey, Settings as S, todayKey, useStore } from '../store';
import { Card, Chip, CircleBtn, Tap, IconBubble, IconName, Palette, PillBtn, Toggle, type, usePalette } from '../theme';

export default function Settings() {
  const c = usePalette();
  const insets = useSafeAreaInsets();
  const { state, setSettings, resetAll, importAll } = useStore();
  const [backupMsg, setBackupMsg] = useState('');
  const [pending, setPending] = useState<Picked | null>(null);
  const s = state.settings;
  const [msg, setMsg] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [calMsg, setCalMsg] = useState('');
  const [busy, setBusy] = useState<'cal' | 'rem' | null>(null);
  const [hkMsg, setHkMsg] = useState('');
  const [page, setPage] = useState<'main' | 'body'>('main');
  const workouts = Object.values(state.workouts);
  const options = [...workouts.map((w) => [w.id, w.short] as const), [null, 'Nghỉ'] as const];
  const wide = options.length > 5;

  const run = async (kind: 'cal' | 'rem', fn: () => Promise<void>) => {
    setBusy(kind);
    try {
      await fn();
    } catch (e: any) {
      setCalMsg(`Không thực hiện được: ${e?.message ?? e}`);
    } finally {
      setBusy(null);
    }
  };
  const pushCal = () =>
    run('cal', async () => {
      const r = await syncCalendar(s, state.workouts);
      setSettings({ calId: r.id });
      setCalMsg(r.msg);
    });
  const pushRem = () =>
    run('rem', async () => {
      const r = await syncReminderList(s, state.workouts);
      setSettings({ remListId: r.id });
      setCalMsg(r.msg);
    });

  const apply = async (p: Partial<S>) => {
    LayoutAnimation.configureNext(LayoutAnimation.create(220, 'easeInEaseOut', 'opacity'));
    setSettings(p);
    setMsg(await syncReminders({ ...s, ...p }, state.workouts));
  };

  const start = parseKey(s.startDate);
  const weeks = Math.floor((parseKey(mondayOf(todayKey())).getTime() - start.getTime()) / (7 * 864e5)) + 1;
  const deloadAt = Math.ceil(weeks / 7) * 7;
  const trainingCount = Object.values(s.schedule).filter(Boolean).length;
  const setDay = (d: number, id: string | null) => {
    const schedule = { ...s.schedule, [d]: id };
    if (s.remind) apply({ schedule });
    else setSettings({ schedule });
  };

  const openPage = (p: 'main' | 'body') => {
    LayoutAnimation.configureNext(LayoutAnimation.create(220, 'easeInEaseOut', 'opacity'));
    setPage(p);
  };
  if (page === 'body') return <Body onBack={() => openPage('main')} />;
  const lastBody = state.body[state.body.length - 1];

  return (
    <ScrollView
      contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 8, gap: 16, paddingBottom: Math.max(insets.bottom, 12) + 110 }}
      showsVerticalScrollIndicator={false}
    >
      <Text style={[type.h1, { color: c.ink, marginTop: 12 }]}>Cài đặt</Text>

      <Tap onPress={() => openPage('body')} scaleTo={0.98}>
        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <IconBubble icon="body" bg={c.pink} color={c.red} size={48} />
          <View style={{ flex: 1 }}>
            <Text style={[type.h3, { color: c.ink }]}>Số đo cơ thể</Text>
            <Text style={[type.small, { color: c.sub }]}>
              {lastBody ? `Lần đo gần nhất ${lastBody.date.slice(8)}/${lastBody.date.slice(5, 7)}` : 'Cân nặng, ngực, tay, eo'}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={c.sub} />
        </Card>
      </Tap>

      <Card tint={c.mint} style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
        <View style={{ flex: 1 }}>
          <Text style={[type.small, { color: c.sub }]}>Chu kỳ tập</Text>
          <Text>
            <Text style={[type.h1, { color: c.ink }]}>Tuần {weeks}</Text>
          </Text>
          <Text style={[type.small, { color: c.ink }]}>Deload vào tuần {deloadAt}, còn {deloadAt - weeks} tuần</Text>
        </View>
        <CircleBtn icon="refresh" label="Bắt đầu lại chu kỳ" onPress={() => setSettings({ startDate: mondayOf(todayKey()) })} />
      </Card>

      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
          <Text style={[type.h2, { color: c.ink }]}>Lịch tập</Text>
          <Text style={[type.smallM, { color: c.green }]}>{trainingCount} buổi/tuần</Text>
        </View>
        <Text style={[type.small, { color: c.sub, marginBottom: 10 }]}>
          Chọn buổi cho từng thứ. Nhắc đi tập tự chạy theo lịch này.
        </Text>
        {WEEK_ORDER.map((d) => (
          <View key={d} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 4 }}>
            <View
              style={{
                width: 40,
                height: 40,
                borderRadius: 20,
                backgroundColor: s.schedule[d] ? c.mint : c.soft,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text style={[type.smallM, { color: c.ink }]}>{DAY_LABEL[d]}</Text>
            </View>
            <ScrollView
              horizontal
              scrollEnabled={wide}
              showsHorizontalScrollIndicator={false}
              style={{ flex: 1 }}
              contentContainerStyle={{ gap: 6, flexGrow: 1 }}
            >
            {options.map(([id, label]) => {
              const on = (s.schedule[d] ?? null) === id;
              return (
                <Tap
                  key={id ?? 'rest'}
                  scaleTo={0.9}
                  onPress={() => setDay(d, id)}
                  style={{
                    ...(wide ? { minWidth: 52, paddingHorizontal: 10 } : { flex: 1 }),
                    height: 40,
                    borderRadius: 20,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: on ? c.sel : c.soft,
                  }}
                >
                  <Text style={[type.smallM, { color: on ? c.onSel : c.sub }]}>{label}</Text>
                </Tap>
              );
            })}
            </ScrollView>
          </View>
        ))}
        <Text style={[type.micro, { color: c.sub, marginTop: 8 }]}>
          {workouts.map((w) => `${w.short} là ${w.name}`).join(', ')}. Đổi lịch không làm thay đổi các ngày đã tập.
        </Text>
        <PillBtn title="Tạo và sửa buổi tập" icon="create-outline" kind="light" style={{ marginTop: 12 }} onPress={() => setEditOpen(true)} />
        <WorkoutsSheet visible={editOpen} onClose={() => setEditOpen(false)} />
      </Card>

      <Card>
        <Text style={[type.h2, { color: c.ink, marginBottom: 4 }]}>Nhắc nhở</Text>
        <Row c={c} icon="notifications-outline" label="Giờ đi tập" sub={trainingDaysLabel(s.schedule)}>
          <Toggle on={s.remind} onChange={(v) => apply({ remind: v })} />
        </Row>
        {s.remind && <TimePick c={c} h={s.remindHour} m={s.remindMin} onChange={(h, m) => apply({ remindHour: h, remindMin: m })} />}
        <Row c={c} icon="moon-outline" label="Check-in buổi tối" sub="Mỗi ngày">
          <Toggle on={s.evening} onChange={(v) => apply({ evening: v })} />
        </Row>
        {s.evening && <TimePick c={c} h={s.eveningHour} m={s.eveningMin} onChange={(h, m) => apply({ eveningHour: h, eveningMin: m })} />}
        {msg ? <Text style={[type.small, { color: c.sub, marginTop: 8 }]}>{msg}</Text> : null}
      </Card>

      {calendarSupported && (
        <Card>
          <Text style={[type.h2, { color: c.ink }]}>Lịch và Lời nhắc iPhone</Text>
          <Text style={[type.small, { color: c.sub, marginBottom: 10 }]}>
            Đưa lịch tập vào app Lịch và app Lời nhắc, lặp lại mỗi tuần. Đổi lịch thì bấm cập nhật.
          </Text>
          <Text style={[type.micro, { color: c.sub, marginBottom: 6 }]}>Giờ bắt đầu tập</Text>
          <TimePick c={c} h={s.trainHour} m={s.trainMin} onChange={(h, m) => setSettings({ trainHour: h, trainMin: m })} />
          <Text style={[type.micro, { color: c.sub, marginTop: 6, marginBottom: 6 }]}>Thời lượng mỗi buổi</Text>
          <View style={{ flexDirection: 'row', gap: 8, marginBottom: 6 }}>
            {[45, 60, 75, 90].map((v) => (
              <Chip key={v} on={s.trainMins === v} tint={c.soft} style={{ flex: 1, paddingHorizontal: 0 }} label={`${v} phút`} onPress={() => setSettings({ trainMins: v })} />
            ))}
          </View>
          <Row c={c} icon="calendar-outline" label="App Lịch" sub={s.calId ? 'Đã thêm, lịch "GymLog"' : 'Chưa thêm'}>
            {s.calId ? (
              <CircleBtn icon="close" size={40} bg={c.soft} label="Gỡ khỏi Lịch" onPress={() => run('cal', async () => { await removeFromCalendar(s.calId); setSettings({ calId: null }); setCalMsg('Đã gỡ lịch "GymLog" khỏi app Lịch.'); })} />
            ) : null}
          </Row>
          <PillBtn title={busy === 'cal' ? 'Đang thêm...' : s.calId ? 'Cập nhật Lịch' : 'Thêm vào Lịch'} icon="calendar" onPress={pushCal} />
          <Row c={c} icon="list-outline" label="App Lời nhắc" sub={s.remListId ? 'Đã thêm, danh sách "GymLog"' : 'Chưa thêm'}>
            {s.remListId ? (
              <CircleBtn icon="close" size={40} bg={c.soft} label="Gỡ khỏi Lời nhắc" onPress={() => run('rem', async () => { await removeFromCalendar(s.remListId); setSettings({ remListId: null }); setCalMsg('Đã gỡ danh sách "GymLog" khỏi Lời nhắc.'); })} />
            ) : null}
          </Row>
          <PillBtn title={busy === 'rem' ? 'Đang thêm...' : s.remListId ? 'Cập nhật Lời nhắc' : 'Thêm vào Lời nhắc'} icon="checkmark-done" kind="light" onPress={pushRem} />
          {calMsg ? <Text style={[type.small, { color: c.green, marginTop: 10 }]}>{calMsg}</Text> : null}
        </Card>
      )}

      {calendarSupported && (
        <Card>
          <Text style={[type.h2, { color: c.ink }]}>Apple Sức khoẻ</Text>
          <Text style={[type.small, { color: c.sub, marginBottom: 4 }]}>
            Đọc nhịp tim, calo, giấc ngủ từ Apple Watch để tính chỉ số mỗi buổi. Khi tập, mở app Bài tập trên đồng hồ và chọn Tập sức mạnh truyền thống.
          </Text>
          <Row c={c} icon="heart-outline" label="Sức khoẻ" sub={s.health ? 'Đã kết nối' : 'Chưa kết nối'}>
            <Toggle
              on={s.health}
              onChange={async (v) => {
                if (!v) {
                  setSettings({ health: false });
                  setHkMsg('Đã ngắt. Muốn thu hồi quyền hẳn thì vào app Sức khoẻ → Hồ sơ → Ứng dụng → GymLog.');
                  return;
                }
                const r = await connectHealth();
                setSettings({ health: r.ok });
                setHkMsg(r.msg);
              }}
            />
          </Row>
          {!healthSupported() ? (
            <Text style={[type.small, { color: c.sub }]}>Chỉ dùng được trong bản GymLog cài trên iPhone.</Text>
          ) : null}
          {hkMsg ? <Text style={[type.small, { color: c.green, marginTop: 6 }]}>{hkMsg}</Text> : null}
        </Card>
      )}

      <Card>
        <Text style={[type.h2, { color: c.ink }]}>Nghỉ giữa hiệp</Text>
        <Text style={[type.small, { color: c.sub }]}>Tự đếm ngược khi tick xong một hiệp</Text>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
          {[60, 90, 120, 180].map((v) => (
            <Chip
              key={v}
              on={s.restSec === v}
              tint={c.soft}
              style={{ flex: 1, paddingHorizontal: 0 }}
              label={v < 120 ? `${v}s` : `${v / 60} phút`}
              onPress={() => setSettings({ restSec: v })}
            />
          ))}
        </View>
      </Card>

      <Card>
        <Text style={[type.h2, { color: c.ink }]}>Mục tiêu protein</Text>
        <Text style={[type.small, { color: c.sub }]}>Khoảng 2g mỗi kg cân nặng</Text>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
          {[110, 125, 140].map((v) => (
            <Chip
              key={v}
              on={s.proteinTarget === v}
              tint={c.soft}
              style={{ flex: 1 }}
              label={`${v}g`}
              onPress={() => setSettings({ proteinTarget: v })}
            />
          ))}
        </View>
      </Card>

      <Card style={{ gap: 10 }}>
        <Text style={[type.h2, { color: c.ink }]}>Dữ liệu</Text>
        <Text style={[type.small, { color: c.sub, marginTop: -6 }]}>Lưu trên máy này. Nên xuất file sao lưu định kỳ và lưu vào Tệp hoặc iCloud Drive.</Text>
        <PillBtn
          title="Xuất file sao lưu"
          icon="share-outline"
          onPress={() =>
            exportBackup(state)
              .then(setBackupMsg)
              .catch((e) => setBackupMsg(`Không xuất được: ${e?.message ?? e}`))
          }
        />
        <PillBtn
          title="Nhập lại từ file"
          icon="download-outline"
          kind="light"
          onPress={() =>
            pickBackup()
              .then((p) => {
                LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
                setPending(p);
                if (p) setBackupMsg('');
              })
              .catch((e) => setBackupMsg(e?.message ?? 'Không đọc được file.'))
          }
        />
        {pending && (
          <View style={{ backgroundColor: c.soft, borderRadius: 24, padding: 16, gap: 10 }}>
            <Text style={[type.bodyM, { color: c.ink }]}>Nhập bản sao lưu này?</Text>
            <Text style={[type.small, { color: c.sub }]}>
              {pending.trained} buổi tập, {pending.days} ngày có ghi chép, {pending.body} lần đo
              {pending.exportedAt ? `, xuất ngày ${new Date(pending.exportedAt).toLocaleDateString('vi-VN')}` : ''}. Dữ liệu
              hiện tại trên máy sẽ được thay bằng bản này.
            </Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <PillBtn
                title="Huỷ"
                kind="light"
                style={{ flex: 1, backgroundColor: c.card }}
                onPress={() => {
                  LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
                  setPending(null);
                }}
              />
              <PillBtn
                title="Nhập"
                icon="checkmark"
                style={{ flex: 1 }}
                onPress={() => {
                  importAll(pending.state);
                  LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
                  setPending(null);
                  setBackupMsg(`Đã nhập ${pending.trained} buổi tập và ${pending.body} lần đo.`);
                  if (pending.state.settings?.remind || pending.state.settings?.evening) {
                    syncReminders({ ...state.settings, ...pending.state.settings } as S, pending.state.workouts ?? state.workouts).then(() => {});
                  }
                }}
              />
            </View>
          </View>
        )}
        {backupMsg ? <Text style={[type.small, { color: c.green }]}>{backupMsg}</Text> : null}
        <PillBtn
          title={confirmReset ? 'Bấm lần nữa để xoá hết' : 'Xoá toàn bộ dữ liệu'}
          kind={confirmReset ? 'danger' : 'light'}
          onPress={() => {
            if (confirmReset) {
              resetAll();
              setConfirmReset(false);
            } else setConfirmReset(true);
          }}
        />
      </Card>
    </ScrollView>
  );
}

function Row({ c, icon, label, sub, children }: { c: Palette; icon: IconName; label: string; sub: string; children: React.ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 10 }}>
      <IconBubble icon={icon} bg={c.soft} size={44} />
      <View style={{ flex: 1 }}>
        <Text style={[type.bodyM, { color: c.ink }]}>{label}</Text>
        <Text style={[type.micro, { color: c.sub }]}>{sub}</Text>
      </View>
      {children}
    </View>
  );
}

function TimePick({ c, h, m, onChange }: { c: Palette; h: number; m: number; onChange: (h: number, m: number) => void }) {
  const step = (dm: number) => {
    const t = (h * 60 + m + dm + 1440) % 1440;
    onChange(Math.floor(t / 60), t % 60);
  };
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        backgroundColor: c.soft,
        borderRadius: 24,
        padding: 8,
        marginBottom: 6,
      }}
    >
      <CircleBtn icon="remove" size={44} label="Lùi 15 phút" onPress={() => step(-15)} />
      <View style={{ alignItems: 'center' }}>
        <Text style={[type.h1, { color: c.ink, fontVariant: ['tabular-nums'] }]}>
          {String(h).padStart(2, '0')}:{String(m).padStart(2, '0')}
        </Text>
        <Text style={[type.micro, { color: c.sub }]}>Mỗi lần bấm 15 phút</Text>
      </View>
      <CircleBtn icon="add" size={44} label="Thêm 15 phút" onPress={() => step(15)} />
    </View>
  );
}
