import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useRef, useState } from "react";
import {
  Keyboard,
  LayoutAnimation,
  ScrollView,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { cancelRest, scheduleRest } from "../notify";
import { DAY_LABEL, Exercise } from "../program";
import {
  addDays,
  lastSession,
  mondayOf,
  parseKey,
  SetLog,
  shouldProgress,
  todayKey,
  useStore,
  workoutFor,
} from "../store";
import {
  Bar,
  Card,
  CheckDot,
  Chip,
  CircleBtn,
  FadeIn,
  IconBubble,
  IconName,
  NumInput,
  Palette,
  PillBtn,
  Tap,
  tick,
  type,
  usePalette,
} from "../theme";
import { WatchCard } from "./HealthCards";

const WEEKDAY = [
  "Chủ nhật",
  "Thứ Hai",
  "Thứ Ba",
  "Thứ Tư",
  "Thứ Năm",
  "Thứ Sáu",
  "Thứ Bảy",
];
const dm = (k: string) => {
  const d = parseKey(k);
  return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`;
};
const volumeOf = (sets: SetLog[] = [], onlyDone = true) =>
  sets.reduce(
    (a, s) =>
      a +
      (onlyDone && !s.done ? 0 : (Number(s.kg) || 0) * (Number(s.reps) || 0)),
    0,
  );
const fmt = (n: number) => Math.round(n).toLocaleString("vi-VN");
const smooth = () =>
  LayoutAnimation.configureNext(
    LayoutAnimation.create(240, "easeInEaseOut", "opacity"),
  );

export default function Today({
  date,
  setDate,
}: {
  date: string;
  setDate: (k: string) => void;
}) {
  const c = usePalette();
  const insets = useSafeAreaInsets();
  const { state, day, updateDay } = useStore();
  const log = day(date);
  const wid = workoutFor(state, date);
  const w = wid ? (state.workouts[wid] ?? null) : null;
  const today = todayKey();
  const restSec = state.settings.restSec;

  // ---- Đồng hồ nghỉ
  const [rest, setRest] = useState<{ end: number; total: number } | null>(null);
  const [now, setNow] = useState(Date.now());
  const notifId = useRef<string | null>(null);
  useEffect(() => {
    if (!rest) return;
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [rest]);
  const left = rest ? Math.max(0, Math.ceil((rest.end - now) / 1000)) : 0;
  useEffect(() => {
    if (rest && left === 0) {
      tick("success");
      setRest(null);
    }
  }, [left, rest]);

  const startRest = async (sec: number, total = sec) => {
    await cancelRest(notifId.current);
    setNow(Date.now());
    setRest({ end: Date.now() + sec * 1000, total });
    notifId.current = await scheduleRest(sec);
  };
  const stopRest = async () => {
    await cancelRest(notifId.current);
    notifId.current = null;
    setRest(null);
  };

  // ---- Tuần
  const mon = mondayOf(date);
  const week = Array.from({ length: 7 }, (_, i) => addDays(mon, i));
  const weekIdx = Math.floor(
    (parseKey(mon).getTime() -
      parseKey(mondayOf(state.settings.startDate)).getTime()) /
      (7 * 864e5),
  );
  const isDeload = weekIdx >= 0 && (weekIdx + 1) % 7 === 0;

  // ---- Số liệu buổi
  const exs = w?.exercises ?? [];
  const totalSets = exs.reduce((a, e) => a + e.sets, 0);
  const doneSets = exs.reduce(
    (a, e) => a + (log.sets[e.id] || []).filter((s) => s.done).length,
    0,
  );
  const volume = exs.reduce((a, e) => a + volumeOf(log.sets[e.id]), 0);
  const lastVolume = exs.reduce(
    (a, e) => a + volumeOf(lastSession(state, e.id, date)?.sets, false),
    0,
  );
  const currentId = exs.find(
    (e) => (log.sets[e.id] || []).filter((s) => s.done).length < e.sets,
  )?.id;

  const [open, setOpen] = useState<string | null | undefined>(undefined);
  useEffect(() => setOpen(undefined), [date, wid]);
  const openId = open === undefined ? currentId : open;

  const scheduled = state.settings.schedule[parseKey(date).getDay()] ?? null;
  const setWorkout = (v: string | null) => {
    smooth();
    updateDay(date, (d) => ({
      ...d,
      workout: v === (scheduled ?? null) ? undefined : v,
    }));
  };

  const health = state.settings.health;
  // Bảng đổi buổi chỉ mở cho đúng ngày đang xem, sang ngày khác tự đóng
  const [pickFor, setPickFor] = useState<string | null>(null);
  const picking = pickFor === date;
  const setPicking = (v: boolean) => setPickFor(v ? date : null);
  const [more, setMore] = useState<"day" | "watch" | null>(null);
  const toggleMore = (v: "day" | "watch") => {
    smooth();
    setMore(more === v ? null : v);
  };
  const allDone = totalSets > 0 && doneSets === totalSets;
  const pct = lastVolume ? Math.round((volume / lastVolume) * 100) : null;
  const dockSpace = Math.max(insets.bottom, 12) + 84;
  const dayLabel =
    date === today
      ? `Hôm nay, ${WEEKDAY[parseKey(date).getDay()].toLowerCase()} ${dm(date)}`
      : `${WEEKDAY[parseKey(date).getDay()]}, ${dm(date)}`;

  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingTop: 8,
          paddingBottom: dockSpace + (rest ? 120 : 24),
          gap: 14,
        }}
        keyboardShouldPersistTaps="handled"
        onScrollBeginDrag={Keyboard.dismiss}
        showsVerticalScrollIndicator={false}
      >
        {/* Đầu trang: ngày + chuyển ngày */}
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <View style={{ flex: 1 }}>
            <Text style={[type.smallM, { color: c.sub }]}>{dayLabel}</Text>
            {date !== today && (
              <Tap
                onPress={() => setDate(today)}
                style={{ alignSelf: "flex-start", marginTop: 2 }}
              >
                <Text style={[type.smallM, { color: c.green }]}>
                  Về hôm nay →
                </Text>
              </Tap>
            )}
          </View>
          <CircleBtn
            icon="chevron-back"
            size={40}
            label="Ngày trước"
            onPress={() => setDate(addDays(date, -1))}
          />
          <CircleBtn
            icon="chevron-forward"
            size={40}
            label="Ngày sau"
            onPress={() => setDate(addDays(date, 1))}
          />
        </View>

        {/* Dải tuần gọn */}
        <View style={{ flexDirection: "row", gap: 6 }}>
          {week.map((k) => {
            const sel = k === date;
            const wk = workoutFor(state, k);
            const checked = state.days[k]?.checkin;
            const short = wk ? (state.workouts[wk]?.short ?? "") : "";
            return (
              <Tap
                key={k}
                onPress={() => setDate(k)}
                scaleTo={0.92}
                accessibilityLabel={`${DAY_LABEL[parseKey(k).getDay()]} ${dm(k)}`}
                style={{
                  flex: 1,
                  alignItems: "center",
                  paddingVertical: 8,
                  borderRadius: 18,
                  backgroundColor: sel ? c.sel : c.card,
                  gap: 1,
                }}
              >
                <Text style={[type.micro, { color: sel ? c.selSub : c.sub }]}>
                  {DAY_LABEL[parseKey(k).getDay()]}
                </Text>
                <Text
                  style={[
                    type.bodyM,
                    { color: sel ? c.onSel : k === today ? c.green : c.ink },
                  ]}
                >
                  {parseKey(k).getDate()}
                </Text>
                {checked ? (
                  <Ionicons name="checkmark-circle" size={12} color={c.green} />
                ) : (
                  <Text
                    style={[
                      type.micro,
                      {
                        fontSize: 10,
                        lineHeight: 12,
                        color: sel ? c.selSub : c.sub,
                      },
                    ]}
                  >
                    {short || " "}
                  </Text>
                )}
              </Tap>
            );
          })}
        </View>

        {/* Thẻ buổi tập của ngày */}
        <Card tint={w ? c.card : c.mint} style={{ gap: 14 }}>
          <View
            style={{ flexDirection: "row", alignItems: "flex-start", gap: 12 }}
          >
            <View style={{ flex: 1 }}>
              <Text style={[type.micro, { color: c.sub, letterSpacing: 0.5 }]}>
                {w
                  ? wid === scheduled
                    ? "THEO LỊCH"
                    : "ĐÃ ĐỔI BUỔI"
                  : "NGÀY NGHỈ"}
              </Text>
              <Text
                style={[type.h1, { color: c.ink }]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.7}
              >
                {w ? w.name : "Nghỉ ngơi"}
              </Text>
              <Text style={[type.small, { color: c.sub }]} numberOfLines={1}>
                {w
                  ? `${w.focus.replace(/ · /g, ", ")} • ${exs.length} bài`
                  : "Đi bộ nhẹ, ăn đủ protein, ngủ sớm"}
              </Text>
            </View>
            <Tap
              onPress={() => {
                smooth();
                setPicking(!picking);
              }}
              accessibilityLabel="Đổi buổi tập"
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 4,
                paddingHorizontal: 12,
                height: 36,
                borderRadius: 18,
                backgroundColor: picking ? c.sel : c.soft,
              }}
            >
              <Ionicons
                name="swap-horizontal"
                size={16}
                color={picking ? c.onSel : c.ink}
              />
              <Text style={[type.smallM, { color: picking ? c.onSel : c.ink }]}>
                Đổi
              </Text>
            </Tap>
          </View>

          {picking && (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {[
                ...Object.values(state.workouts).map(
                  (x) => [x.id, x.name] as const,
                ),
                [null, "Nghỉ"] as const,
              ].map(([id, name]) => (
                <Chip
                  key={id ?? "rest"}
                  label={id === scheduled ? `${name} (lịch)` : name}
                  on={wid === id}
                  tint={c.soft}
                  onPress={() => {
                    setWorkout(id);
                    setPicking(false);
                  }}
                />
              ))}
            </View>
          )}

          {w && (
            <View style={{ gap: 8 }}>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "baseline",
                  justifyContent: "space-between",
                }}
              >
                <Text style={[type.bodyM, { color: c.ink }]}>
                  {allDone ? "Xong cả buổi" : `${doneSets}/${totalSets} hiệp`}
                </Text>
                <Text style={[type.small, { color: c.sub }]}>
                  {fmt(volume)} kg{pct !== null ? ` • ${pct}% lần trước` : ""}
                </Text>
              </View>
              <Bar
                value={totalSets ? doneSets / totalSets : 0}
                color={c.green}
                height={10}
              />
            </View>
          )}

          {isDeload && w && (
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 8,
                backgroundColor: c.sky,
                borderRadius: 16,
                padding: 10,
              }}
            >
              <Ionicons name="leaf" size={16} color={c.teal} />
              <Text style={[type.small, { color: c.ink, flex: 1 }]}>
                Tuần deload: giảm tạ khoảng 40%, giữ nguyên số bài.
              </Text>
            </View>
          )}
        </Card>

        {/* Danh sách bài: trọng tâm của màn hình */}
        {exs.map((ex) => (
          <ExerciseCard
            key={ex.id}
            ex={ex}
            c={c}
            current={ex.id === currentId}
            open={ex.id === openId}
            toggle={() => {
              smooth();
              setOpen(ex.id === openId ? null : ex.id);
            }}
            sets={log.sets[ex.id]}
            last={lastSession(state, ex.id, date)}
            onChange={(sets) =>
              updateDay(date, (d) => ({
                ...d,
                sets: { ...d.sets, [ex.id]: sets },
              }))
            }
            onSetDone={(isLast) => {
              if (!isLast) startRest(restSec);
              else {
                smooth();
                setOpen(undefined);
              }
            }}
          />
        ))}

        {/* Kết thúc buổi = check-in */}
        {w && (
          <PillBtn
            title={
              log.checkin
                ? "Đã hoàn thành buổi tập"
                : allDone
                  ? "Hoàn thành buổi tập"
                  : "Kết thúc buổi tập"
            }
            icon={log.checkin ? "checkmark-circle" : "flag"}
            kind={log.checkin ? "light" : allDone ? "dark" : "light"}
            style={
              log.checkin
                ? { backgroundColor: c.mint }
                : allDone
                  ? undefined
                  : { backgroundColor: c.card }
            }
            onPress={() => {
              if (!log.checkin) tick("success");
              updateDay(date, (d) => ({ ...d, checkin: !d.checkin }));
            }}
          />
        )}

        {!w && (
          <PillBtn
            title={log.checkin ? "Đã check-in" : "Check-in ngày nghỉ"}
            icon={log.checkin ? "checkmark-circle" : "arrow-forward"}
            kind={log.checkin ? "light" : "dark"}
            style={log.checkin ? { backgroundColor: c.mint } : undefined}
            onPress={() =>
              updateDay(date, (d) => ({ ...d, checkin: !d.checkin }))
            }
          />
        )}

        {/* Phần phụ: gập sẵn để màn hình gọn */}
        <View style={{ gap: 10, marginTop: 6 }}>
          {health && (
            <Fold
              c={c}
              icon="watch"
              tint={c.red}
              title="Apple Watch"
              open={more === "watch"}
              onPress={() => toggleMore("watch")}
            >
              <WatchCard
                date={date}
                setsDone={doneSets}
                title={w?.name ?? null}
                bare
              />
            </Fold>
          )}
        </View>
      </ScrollView>

      {rest && (
        <FadeIn
          style={{
            position: "absolute",
            left: 16,
            right: 16,
            bottom: dockSpace,
          }}
        >
          <View
            style={{
              backgroundColor: c.dock,
              borderRadius: 28,
              padding: 18,
              gap: 12,
              shadowColor: "#000",
              shadowOpacity: 0.25,
              shadowRadius: 20,
              shadowOffset: { width: 0, height: 8 },
              elevation: 10,
            }}
          >
            <View
              style={{ flexDirection: "row", alignItems: "center", gap: 10 }}
            >
              <View style={{ flex: 1 }}>
                <Text style={[type.small, { color: "#9BA39E" }]}>
                  Nghỉ giữa hiệp
                </Text>
                <Text
                  style={[
                    type.h1,
                    { color: "#FFFFFF", fontVariant: ["tabular-nums"] },
                  ]}
                >
                  {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
                </Text>
              </View>
              <Tap
                onPress={() => startRest(left + 30, rest.total + 30)}
                style={{
                  height: 48,
                  paddingHorizontal: 18,
                  borderRadius: 24,
                  backgroundColor: "#2A2E2C",
                  justifyContent: "center",
                }}
              >
                <Text style={[type.bodyM, { color: "#FFFFFF" }]}>+30s</Text>
              </Tap>
              <CircleBtn
                icon="close"
                size={48}
                bg="#FFFFFF"
                color="#121614"
                label="Bỏ nghỉ"
                onPress={stopRest}
              />
            </View>
            <Bar
              value={1 - left / rest.total}
              color={c.green}
              track="#2A2E2C"
              height={6}
            />
          </View>
        </FadeIn>
      )}
    </View>
  );
}

function ExerciseCard({
  ex,
  c,
  current,
  open,
  toggle,
  sets,
  last,
  onChange,
  onSetDone,
}: {
  ex: Exercise;
  c: Palette;
  current: boolean;
  open: boolean;
  toggle: () => void;
  sets?: SetLog[];
  last: { date: string; sets: SetLog[] } | null;
  onChange: (s: SetLog[]) => void;
  onSetDone: (isLastOfExercise: boolean) => void;
}) {
  const rows: SetLog[] = Array.from(
    { length: ex.sets },
    (_, i) => sets?.[i] || { kg: "", reps: "", done: false },
  );
  const up = last ? shouldProgress(ex, last.sets) : false;
  const done = rows.filter((r) => r.done).length;
  const allDone = done === rows.length;
  const timed = ex.unit === "giây" || ex.unit === "phút";
  const unitLabel = ex.unit === "phút" ? "phút" : timed ? "giây" : "rep";
  const range =
    ex.repMin === ex.repMax ? `${ex.repMin}` : `${ex.repMin}-${ex.repMax}`;
  const tint = current ? c.mint : c.card;
  const inner = current ? c.card : c.soft;

  const edit = (i: number, p: Partial<SetLog>) => {
    const next = rows.map((r, j) => (j === i ? { ...r, ...p } : r));
    // Nhập kg ở hiệp đầu thì tự điền cho các hiệp sau đang trống
    if (p.kg !== undefined && i === 0)
      next.forEach((r, j) => j > 0 && !r.kg && !r.done && (r.kg = p.kg!));
    onChange(next);
    return next;
  };

  const lastText = last
    ? `Lần trước ${dm(last.date)}: ${last.sets
        .filter((s) => s.kg || s.reps)
        .map((s) => `${s.kg || "0"}×${s.reps || "0"}`)
        .join(", ")}`
    : "Chưa có số liệu lần trước";

  return (
    <Card tint={tint} style={{ padding: 18 }}>
      <Tap
        onPress={toggle}
        scaleTo={0.98}
        style={{ flexDirection: "row", alignItems: "center", gap: 14 }}
      >
        <IconBubble
          icon={
            allDone ? "checkmark" : timed ? "timer-outline" : "barbell-outline"
          }
          bg={allDone ? c.green : inner}
          color={allDone ? "#FFFFFF" : timed ? c.gold : c.teal}
          size={52}
        />
        <View style={{ flex: 1 }}>
          <Text style={[type.h3, { color: c.ink }]} numberOfLines={1}>
            {ex.name}
          </Text>
          <Text style={[type.small, { color: c.sub }]}>
            {ex.sets} × {range} {unitLabel} • {done}/{ex.sets} hiệp
          </Text>
        </View>
        <View
          style={{
            width: 44,
            height: 44,
            borderRadius: 22,
            backgroundColor: inner,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Ionicons name={open ? "remove" : "add"} size={22} color={c.ink} />
        </View>
      </Tap>

      {(up || ex.tip) && (
        <View
          style={{
            flexDirection: "row",
            flexWrap: "wrap",
            gap: 8,
            marginTop: 14,
          }}
        >
          {up && <Tag text="Lên tạ ↑" bg={c.pink} color={c.red} />}
          {ex.tip && (
            <Tag text={ex.tip.replace("–", "-")} bg={inner} color={c.ink} />
          )}
        </View>
      )}

      {open && (
        <View style={{ marginTop: 16, gap: 10 }}>
          <Text style={[type.small, { color: c.sub }]}>{lastText}</Text>
          <View style={{ flexDirection: "row", gap: 10, paddingHorizontal: 4 }}>
            <Text style={[type.micro, { width: 36, color: c.sub }]}>HIỆP</Text>
            <Text
              style={[
                type.micro,
                { flex: 1, color: c.sub, textAlign: "center" },
              ]}
            >
              {timed ? "TẠ THÊM" : "KG"}
            </Text>
            <Text
              style={[
                type.micro,
                { flex: 1, color: c.sub, textAlign: "center" },
              ]}
            >
              {unitLabel.toUpperCase()}
            </Text>
            <View style={{ width: 44 }} />
          </View>
          {rows.map((r, i) => {
            const prev = last?.sets[i];
            return (
              <View
                key={i}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 10,
                  opacity: r.done ? 0.55 : 1,
                }}
              >
                <View
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 18,
                    backgroundColor: inner,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Text style={[type.smallM, { color: c.ink }]}>{i + 1}</Text>
                </View>
                <NumInput
                  value={r.kg}
                  placeholder={prev?.kg || "0"}
                  onChange={(t) => edit(i, { kg: t })}
                  bg={inner}
                />
                <NumInput
                  value={r.reps}
                  placeholder={prev?.reps || String(ex.repMax)}
                  onChange={(t) => edit(i, { reps: t })}
                  bg={inner}
                />
                <CheckDot
                  on={r.done}
                  size={44}
                  label={`Xong hiệp ${i + 1}`}
                  onPress={() => {
                    const d = !r.done;
                    const next = edit(i, {
                      done: d,
                      kg: r.kg || prev?.kg || "",
                      reps: r.reps || prev?.reps || String(ex.repMax),
                    });
                    if (d) onSetDone(next.every((x) => x.done));
                  }}
                />
              </View>
            );
          })}
        </View>
      )}
    </Card>
  );
}

/** Một dòng gập/mở cho phần phụ */
function Fold({
  c,
  icon,
  tint,
  title,
  badge,
  open,
  onPress,
  children,
}: {
  c: Palette;
  icon: IconName;
  tint?: string;
  title: string;
  badge?: string;
  open: boolean;
  onPress: () => void;
  children: React.ReactNode;
}) {
  return (
    <Card style={{ paddingVertical: 14 }}>
      <Tap
        onPress={onPress}
        scaleTo={0.98}
        style={{ flexDirection: "row", alignItems: "center", gap: 12 }}
      >
        <IconBubble icon={icon} bg={c.soft} color={tint ?? c.ink} size={36} />
        <Text style={[type.bodyM, { color: c.ink, flex: 1 }]}>{title}</Text>
        {badge ? (
          <Text style={[type.smallM, { color: c.sub }]}>{badge}</Text>
        ) : null}
        <Ionicons
          name={open ? "chevron-up" : "chevron-down"}
          size={18}
          color={c.sub}
        />
      </Tap>
      {open && <View style={{ marginTop: 12 }}>{children}</View>}
    </Card>
  );
}

function Tag({ text, bg, color }: { text: string; bg: string; color: string }) {
  return (
    <View
      style={{
        backgroundColor: bg,
        borderRadius: 999,
        paddingHorizontal: 14,
        paddingVertical: 7,
      }}
    >
      <Text style={[type.smallM, { color }]}>{text}</Text>
    </View>
  );
}
