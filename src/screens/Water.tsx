import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useState } from "react";
import {
  Animated,
  Easing,
  LayoutAnimation,
  ScrollView,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { syncWater } from "../notify";
import {
  addDays,
  parseKey,
  Settings,
  todayKey,
  useStore,
  WaterEntry,
} from "../store";
import {
  Card,
  Chip,
  CircleBtn,
  FadeIn,
  IconBubble,
  IconName,
  Palette,
  Tap,
  tick,
  Toggle,
  type,
  usePalette,
} from "../theme";

const DRINKS: { ml: number; label: string; icon: IconName }[] = [
  { ml: 150, label: "Tách", icon: "cafe" },
  { ml: 250, label: "Ly", icon: "water" },
  { ml: 330, label: "Lon", icon: "beer" },
  { ml: 500, label: "Chai", icon: "flask" },
];
const SHORT = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
const WEEKDAY = [
  "Chủ nhật",
  "Thứ Hai",
  "Thứ Ba",
  "Thứ Tư",
  "Thứ Năm",
  "Thứ Sáu",
  "Thứ Bảy",
];

const hm = (t: number) => {
  const d = new Date(t);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};
const liters = (ml: number) =>
  `${(ml / 1000).toLocaleString("vi-VN", { maximumFractionDigits: 2 })} l`;
const total = (w?: WaterEntry[]) => (w ?? []).reduce((a, x) => a + x.ml, 0);
const smooth = () =>
  LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);

/** Lời nhắn đổi theo tiến độ */
function cheer(pct: number, left: number) {
  if (pct >= 1) return "Đủ nước hôm nay rồi, cơ bắp cảm ơn bạn 🎉";
  if (pct === 0) return "Mở màn ngày mới bằng một ly nước nhé 💧";
  if (pct < 0.3) return `Khởi động tốt. Còn ${liters(left)} nữa thôi`;
  if (pct < 0.6) return `Gần nửa chặng rồi, còn ${liters(left)}`;
  if (pct < 0.85) return `Hơn nửa đường rồi, giữ nhịp nhé. Còn ${liters(left)}`;
  return `Sắp về đích! Thêm ${liters(left)} là xong 💪`;
}

export default function Water() {
  const c = usePalette();
  const insets = useSafeAreaInsets();
  const { state, updateDay, setSettings } = useStore();
  const st = state.settings;
  const goal = st.waterGoal;
  const today = todayKey();
  const [date, setDate] = useState(today);
  const log = state.days[date]?.water ?? [];
  const sum = total(log);
  const pct = Math.min(1, sum / goal);
  const [pops, setPops] = useState<{ id: number; ml: number }[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const bump = useState(() => new Animated.Value(1))[0];

  // Chuỗi ngày đạt mục tiêu: tính tới hôm qua, cộng hôm nay nếu đã đạt
  const streak = (() => {
    let n = 0;
    let k =
      total(state.days[today]?.water) >= goal ? today : addDays(today, -1);
    while (total(state.days[k]?.water) >= goal) {
      n++;
      k = addDays(k, -1);
    }
    return n;
  })();
  const week = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  const avg = Math.round(
    week.reduce((a, k) => a + total(state.days[k]?.water), 0) / 7,
  );

  const add = (ml: number) => {
    const now = new Date();
    const d = parseKey(date);
    d.setHours(
      now.getHours(),
      now.getMinutes(),
      now.getSeconds(),
      now.getMilliseconds(),
    );
    const reached = sum < goal && sum + ml >= goal;
    tick(reached ? "success" : "light");
    updateDay(date, (x) => ({
      ...x,
      water: [...(x.water ?? []), { t: d.getTime(), ml }].sort(
        (a, b) => a.t - b.t,
      ),
    }));
    setPops((p) => [...p, { id: d.getTime(), ml }]);
    bump.setValue(0.94);
    Animated.spring(bump, {
      toValue: 1,
      speed: 14,
      bounciness: 14,
      useNativeDriver: true,
    }).start();
  };
  const remove = (t: number) => {
    smooth();
    updateDay(date, (x) => ({
      ...x,
      water: (x.water ?? []).filter((e) => e.t !== t),
    }));
  };
  const setRemind = async (p: Partial<Settings>) => {
    const next = { ...st, ...p };
    setSettings(p);
    if (next.waterRemind || p.waterRemind === false)
      setMsg(await syncWater(next));
  };

  const dateLabel =
    date === today
      ? "Hôm nay"
      : `${WEEKDAY[parseKey(date).getDay()]}, ${String(parseKey(date).getDate()).padStart(2, "0")}/${String(parseKey(date).getMonth() + 1).padStart(2, "0")}`;

  return (
    <ScrollView
      contentContainerStyle={{
        paddingHorizontal: 20,
        paddingTop: 8,
        gap: 16,
        paddingBottom: Math.max(insets.bottom, 12) + 110,
      }}
      showsVerticalScrollIndicator={false}
    >
      {/* Đầu trang */}
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 8,
          marginTop: 12,
        }}
      >
        <View style={{ flex: 1 }}>
          <Text
            style={[type.h1, { color: c.ink }]}
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            Uống nước
          </Text>
          <Text style={[type.smallM, { color: c.sub }]}>{dateLabel}</Text>
        </View>
        <CircleBtn
          icon="chevron-back"
          label="Ngày trước"
          size={40}
          onPress={() => setDate(addDays(date, -1))}
        />
        <CircleBtn
          icon="chevron-forward"
          label="Ngày sau"
          size={40}
          onPress={() => date < today && setDate(addDays(date, 1))}
          color={date < today ? c.ink : c.sub}
        />
      </View>

      {/* Bình nước chính */}
      <Card style={{ alignItems: "center", gap: 16, paddingVertical: 24 }}>
        <Text style={[type.bodyM, { color: c.ink, textAlign: "center" }]}>
          {cheer(pct, Math.max(0, goal - sum))}
        </Text>
        <View style={{ alignItems: "center" }}>
          <Animated.View style={{ transform: [{ scale: bump }] }}>
            <Bottle c={c} pct={pct} done={pct >= 1} />
          </Animated.View>
          {pops.map((p) => (
            <Pop
              key={p.id}
              ml={p.ml}
              c={c}
              onEnd={() => setPops((x) => x.filter((y) => y.id !== p.id))}
            />
          ))}
        </View>
        <Text>
          <Text style={[type.h1, { color: c.ink }]}>{liters(sum)}</Text>
          <Text style={[type.body, { color: c.sub }]}> / {liters(goal)}</Text>
        </Text>

        {/* Nút ghi nhanh */}
        <View style={{ flexDirection: "row", gap: 8, alignSelf: "stretch" }}>
          {DRINKS.map((d) => {
            const main = d.ml === 250;
            return (
              <Tap
                key={d.ml}
                onPress={() => add(d.ml)}
                accessibilityRole="button"
                accessibilityLabel={`Ghi ${d.ml} ml`}
                style={{
                  flex: 1,
                  height: 84,
                  borderRadius: 22,
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 4,
                  backgroundColor: main ? c.sel : c.sky,
                }}
              >
                <Ionicons
                  name={d.icon}
                  size={22}
                  color={main ? c.onSel : c.teal}
                />
                <Text style={[type.smallM, { color: main ? c.onSel : c.ink }]}>
                  {d.ml} ml
                </Text>
                <Text
                  style={[
                    type.small,
                    {
                      color: main ? c.selSub : c.sub,
                      fontSize: 12,
                      lineHeight: 14,
                    },
                  ]}
                >
                  {d.label}
                </Text>
              </Tap>
            );
          })}
        </View>
      </Card>

      {/* Chỉ số nhanh */}
      <View style={{ flexDirection: "row", gap: 10 }}>
        <Mini
          c={c}
          icon="flame"
          color={c.red}
          value={`${streak}`}
          of=" ngày"
          label="Chuỗi đạt"
        />
        <Mini
          c={c}
          icon="water"
          color={c.teal}
          value={`${log.length}`}
          of=" lần"
          label="Đã uống"
        />
        <Mini
          c={c}
          icon="trophy"
          color={c.gold}
          value={(avg / 1000).toLocaleString("vi-VN", {
            maximumFractionDigits: 1,
          })}
          of=" l"
          label="TB 7 ngày"
        />
      </View>

      {/* Nhật ký trong ngày */}
      <Card style={{ gap: 6 }}>
        <View style={{ flexDirection: "row", alignItems: "baseline" }}>
          <Text style={[type.h2, { color: c.ink, flex: 1 }]}>Nhật ký</Text>
          <Text style={[type.smallM, { color: c.sub }]}>{log.length} lần</Text>
        </View>
        <Timeline c={c} log={log} onRemove={remove} />
      </Card>

      {/* Lịch sử 7 ngày */}
      <Card style={{ gap: 12 }}>
        <Week
          c={c}
          days={week}
          goal={goal}
          selected={date}
          onPick={(k) => {
            smooth();
            setDate(k);
          }}
        />
      </Card>

      {/* Mục tiêu và nhắc nhở */}
      <Card style={{ gap: 14 }}>
        <Text style={[type.h2, { color: c.ink }]}>Mục tiêu và nhắc nhở</Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <IconBubble icon="flag" bg={c.soft} color={c.green} size={40} />
          <Text style={[type.bodyM, { color: c.ink, flex: 1 }]}>
            Mỗi ngày
          </Text>
          <CircleBtn
            icon="remove"
            label="Giảm mục tiêu"
            size={40}
            bg={c.soft}
            onPress={() =>
              setSettings({ waterGoal: Math.max(1000, goal - 250) })
            }
          />
          <Text
            style={[
              type.bodyM,
              { color: c.ink, minWidth: 56, textAlign: "center" },
            ]}
          >
            {liters(goal)}
          </Text>
          <CircleBtn
            icon="add"
            label="Tăng mục tiêu"
            size={40}
            bg={c.soft}
            onPress={() =>
              setSettings({ waterGoal: Math.min(5000, goal + 250) })
            }
          />
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <IconBubble
            icon="notifications"
            bg={c.soft}
            color={c.gold}
            size={40}
          />
          <View style={{ flex: 1 }}>
            <Text style={[type.bodyM, { color: c.ink }]}>Nhắc uống nước</Text>
            <Text style={[type.small, { color: c.sub }]}>
              {msg ??
                `Mỗi ${st.waterEvery} tiếng, ${st.waterFrom}h đến ${st.waterTo}h`}
            </Text>
          </View>
          <Toggle
            on={st.waterRemind}
            onChange={() => setRemind({ waterRemind: !st.waterRemind })}
          />
        </View>
        {st.waterRemind && (
          <FadeIn style={{ gap: 10 }}>
            <Text style={[type.small, { color: c.sub }]}>Nhắc mỗi</Text>
            <View style={{ flexDirection: "row", gap: 8 }}>
              {[1, 2, 3].map((h) => (
                <Chip
                  key={h}
                  label={`${h} tiếng`}
                  on={st.waterEvery === h}
                  tint={c.soft}
                  onPress={() => setRemind({ waterEvery: h })}
                />
              ))}
            </View>
            <Text style={[type.small, { color: c.sub }]}>Khung giờ</Text>
            <View style={{ flexDirection: "row", gap: 8 }}>
              {[
                [7, 21],
                [8, 22],
                [9, 23],
              ].map(([a, b]) => (
                <Chip
                  key={a}
                  label={`${a}h đến ${b}h`}
                  on={st.waterFrom === a && st.waterTo === b}
                  tint={c.soft}
                  onPress={() => setRemind({ waterFrom: a, waterTo: b })}
                />
              ))}
            </View>
          </FadeIn>
        )}
      </Card>
    </ScrollView>
  );
}

const BW = 170;
const BH = 230;

/** Bình nước: mực nước dâng theo tiến độ, 2 lớp sóng chạy ngược nhau và bọt khí nổi lên */
function Bottle({ c, pct, done }: { c: Palette; pct: number; done: boolean }) {
  const level = useState(() => new Animated.Value(0))[0];
  const w1 = useState(() => new Animated.Value(0))[0];
  const w2 = useState(() => new Animated.Value(0))[0];

  useEffect(() => {
    Animated.spring(level, {
      toValue: pct,
      speed: 6,
      bounciness: 8,
      useNativeDriver: true,
    }).start();
  }, [pct, level]);
  useEffect(() => {
    const loop = (v: Animated.Value, ms: number) =>
      Animated.loop(
        Animated.timing(v, {
          toValue: 1,
          duration: ms,
          easing: Easing.linear,
          useNativeDriver: true,
        }),
      );
    const a = loop(w1, 2600);
    const b = loop(w2, 4200);
    a.start();
    b.start();
    return () => {
      a.stop();
      b.stop();
    };
  }, [w1, w2]);

  const color = c.teal;
  // Mặt nước nằm cao hơn đáy một chút khi trống để luôn thấy gợn sóng
  const rise = level.interpolate({
    inputRange: [0, 1],
    outputRange: [BH - 14, 20],
  });
  const pctText = `${Math.round(pct * 100)}%`;

  return (
    <View style={{ alignItems: "center" }}>
      {/* Nắp bình */}
      <View
        style={{
          width: 64,
          height: 18,
          borderTopLeftRadius: 8,
          borderTopRightRadius: 8,
          backgroundColor: c.ink,
          opacity: 0.85,
        }}
      />
      <View
        style={{
          width: 84,
          height: 10,
          backgroundColor: c.soft,
          borderRadius: 4,
          marginBottom: -2,
        }}
      />
      <View
        style={{
          width: BW,
          height: BH,
          borderRadius: 44,
          backgroundColor: c.sky,
          overflow: "hidden",
          borderWidth: 4,
          borderColor: c.soft,
        }}
      >
        <Animated.View
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: 0,
            height: BH + 40,
            transform: [{ translateY: rise }],
          }}
        >
          {/* Sóng phía sau */}
          <Animated.View
            style={{
              position: "absolute",
              top: -14,
              left: 0,
              opacity: 0.45,
              transform: [
                {
                  translateX: w2.interpolate({
                    inputRange: [0, 1],
                    outputRange: [-BW, 0],
                  }),
                },
              ],
            }}
          >
            <Wave color={color} amp={7} />
          </Animated.View>
          {/* Sóng phía trước */}
          <Animated.View
            style={{
              position: "absolute",
              top: -10,
              left: 0,
              transform: [
                {
                  translateX: w1.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, -BW],
                  }),
                },
              ],
            }}
          >
            <Wave color={color} amp={5} />
          </Animated.View>
          <View
            style={{
              position: "absolute",
              top: 8,
              left: 0,
              right: 0,
              bottom: 0,
              backgroundColor: color,
            }}
          />
          {pct > 0.05 &&
            [0.18, 0.42, 0.66, 0.82].map((x, i) => (
              <Bubble key={i} x={x * BW} delay={i * 700} pct={pct} />
            ))}
        </Animated.View>

        {/* Vạch chia */}
        {[0.25, 0.5, 0.75].map((m) => (
          <View
            key={m}
            style={{
              position: "absolute",
              right: 14,
              top: BH * (1 - m) - 1,
              width: 16,
              height: 2,
              borderRadius: 1,
              backgroundColor: "#FFFFFF",
              opacity: 0.6,
            }}
          />
        ))}
        {/* Vệt sáng */}
        <View
          style={{
            position: "absolute",
            left: 16,
            top: 24,
            width: 10,
            height: BH * 0.45,
            borderRadius: 5,
            backgroundColor: "#FFFFFF",
            opacity: 0.35,
          }}
        />

        <View
          style={{ ...absFill, alignItems: "center", justifyContent: "center" }}
        >
          <Text
            style={[
              type.h1,
              {
                fontSize: 40,
                lineHeight: 46,
                color: pct > 0.45 ? "#FFFFFF" : c.ink,
              },
            ]}
          >
            {pctText}
          </Text>
          {done && (
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 4,
                marginTop: 6,
                paddingHorizontal: 10,
                paddingVertical: 4,
                borderRadius: 999,
                backgroundColor: "rgba(255,255,255,0.25)",
              }}
            >
              <Ionicons name="checkmark" size={14} color="#FFFFFF" />
              <Text style={[type.smallM, { color: "#FFFFFF" }]}>
                Đạt mục tiêu
              </Text>
            </View>
          )}
        </View>
      </View>
    </View>
  );
}
const absFill = {
  position: "absolute" as const,
  left: 0,
  right: 0,
  top: 0,
  bottom: 0,
};

/** Một dải sóng dài gấp đôi bình, trượt ngang để tạo chuyển động liền mạch */
function Wave({ color, amp }: { color: string; amp: number }) {
  const W = BW * 2;
  const H = 24;
  const mid = 12;
  let d = `M0 ${mid}`;
  for (let i = 0; i < 4; i++) {
    const x = (i * W) / 4;
    const q = W / 8;
    d += ` Q${x + q / 2} ${mid - amp} ${x + q} ${mid} T${x + 2 * q} ${mid}`;
  }
  d += ` L${W} ${H} L0 ${H} Z`;
  return (
    <Svg width={W} height={H}>
      <Path d={d} fill={color} />
    </Svg>
  );
}

/** Bọt khí nổi từ đáy lên mặt nước rồi tan */
function Bubble({ x, delay, pct }: { x: number; delay: number; pct: number }) {
  const v = useState(() => new Animated.Value(0))[0];
  useEffect(() => {
    const a = Animated.loop(
      Animated.sequence([
        Animated.delay(delay),
        Animated.timing(v, {
          toValue: 1,
          duration: 2400,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(v, { toValue: 0, duration: 0, useNativeDriver: true }),
      ]),
    );
    a.start();
    return () => a.stop();
  }, [v, delay]);
  const travel = BH * pct - 10;
  const size = 6 + (delay / 700) * 2;
  return (
    <Animated.View
      style={{
        position: "absolute",
        left: x,
        top: BH * pct,
        width: size,
        height: size,
        borderRadius: size / 2,
        borderWidth: 1.5,
        borderColor: "#FFFFFF",
        opacity: v.interpolate({
          inputRange: [0, 0.1, 0.8, 1],
          outputRange: [0, 0.8, 0.6, 0],
        }),
        transform: [
          {
            translateY: v.interpolate({
              inputRange: [0, 1],
              outputRange: [0, -travel],
            }),
          },
        ],
      }}
    />
  );
}

/** Nhãn "+250 ml" bay lên rồi mờ dần mỗi lần ghi */
function Pop({ ml, c, onEnd }: { ml: number; c: Palette; onEnd: () => void }) {
  const v = useState(() => new Animated.Value(0))[0];
  useEffect(() => {
    Animated.timing(v, {
      toValue: 1,
      duration: 1100,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start(onEnd);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: "absolute",
        top: BH / 2,
        backgroundColor: c.sel,
        borderRadius: 999,
        paddingHorizontal: 14,
        paddingVertical: 6,
        opacity: v.interpolate({
          inputRange: [0, 0.15, 0.7, 1],
          outputRange: [0, 1, 1, 0],
        }),
        transform: [
          {
            translateY: v.interpolate({
              inputRange: [0, 1],
              outputRange: [0, -BH / 2 - 10],
            }),
          },
          {
            scale: v.interpolate({
              inputRange: [0, 0.2, 1],
              outputRange: [0.6, 1.1, 1],
            }),
          },
        ],
      }}
    >
      <Text style={[type.bodyM, { color: c.onSel }]}>+{ml} ml 💧</Text>
    </Animated.View>
  );
}

function Mini({
  c,
  icon,
  color,
  value,
  of,
  label,
}: {
  c: Palette;
  icon: IconName;
  color: string;
  value: string;
  of: string;
  label: string;
}) {
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: c.card,
        borderRadius: 24,
        padding: 14,
        gap: 10,
      }}
    >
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

/** Từng lần uống trong ngày dạng dòng thời gian, mới nhất ở trên */
function Timeline({
  c,
  log,
  onRemove,
}: {
  c: Palette;
  log: WaterEntry[];
  onRemove: (t: number) => void;
}) {
  if (!log.length)
    return (
      <View style={{ alignItems: "center", paddingVertical: 18, gap: 6 }}>
        <Text style={{ fontSize: 34 }}>🥛</Text>
        <Text style={[type.small, { color: c.sub, textAlign: "center" }]}>
          Chưa có lần nào. Bấm một mức ở trên, giờ uống sẽ được ghi lại ở đây.
        </Text>
      </View>
    );
  const after = log.map((_, i) => total(log.slice(0, i + 1)));
  const rows = [...log].reverse();
  return (
    <View>
      {rows.map((e, i) => {
        const drink = DRINKS.find((d) => d.ml === e.ml);
        const lastRow = i === rows.length - 1;
        return (
          <View
            key={e.t}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 12,
              minHeight: 56,
            }}
          >
            <Text style={[type.bodyM, { color: c.ink, width: 50 }]}>
              {hm(e.t)}
            </Text>
            {/* Đường nối các mốc */}
            <View
              style={{ width: 28, alignSelf: "stretch", alignItems: "center" }}
            >
              <View
                style={{
                  position: "absolute",
                  top: i ? 0 : "50%",
                  bottom: lastRow ? "50%" : 0,
                  width: 2,
                  backgroundColor: c.sky,
                }}
              />
              <View style={{ flex: 1, justifyContent: "center" }}>
                <IconBubble
                  icon={drink?.icon ?? "water"}
                  bg={c.sky}
                  color={c.teal}
                  size={28}
                />
              </View>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[type.bodyM, { color: c.ink }]}>
                {e.ml} ml{drink ? ` • ${drink.label}` : ""}
              </Text>
              <Text style={[type.small, { color: c.sub }]}>
                Tổng {liters(after[log.length - 1 - i])}
              </Text>
            </View>
            <Tap
              onPress={() => onRemove(e.t)}
              accessibilityLabel={`Xoá lần uống lúc ${hm(e.t)}`}
              style={{
                width: 40,
                height: 40,
                borderRadius: 20,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: c.soft,
              }}
            >
              <Ionicons name="close" size={18} color={c.sub} />
            </Tap>
          </View>
        );
      })}
    </View>
  );
}

/** Cột 7 ngày, bấm một cột để xem nhật ký ngày đó */
function Week({
  c,
  days,
  goal,
  selected,
  onPick,
}: {
  c: Palette;
  days: string[];
  goal: number;
  selected: string;
  onPick: (k: string) => void;
}) {
  const { state } = useStore();
  const today = days[days.length - 1];
  const vals = days.map((k) => total(state.days[k]?.water));
  const hit = vals.filter((v) => v >= goal).length;
  const max = Math.max(goal * 1.15, ...vals);
  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: "row", alignItems: "baseline" }}>
        <Text style={[type.h2, { color: c.ink, flex: 1 }]}>7 ngày</Text>
        <Text style={[type.smallM, { color: hit ? c.green : c.sub }]}>
          Đạt {hit}/7 ngày
        </Text>
      </View>
      <View style={{ flexDirection: "row", gap: 8, height: 140 }}>
        {days.map((k, i) => {
          const v = vals[i];
          const ok = v >= goal;
          const cur = k === selected;
          return (
            <Tap
              key={k}
              onPress={() => onPick(k)}
              style={{ flex: 1, alignItems: "center", gap: 4 }}
            >
              <Text
                style={[type.small, { color: c.sub, fontSize: 11 }]}
                numberOfLines={1}
              >
                {v ? liters(v).replace(" l", "") : ""}
              </Text>
              <View
                style={{
                  flex: 1,
                  width: "100%",
                  borderRadius: 12,
                  backgroundColor: c.soft,
                  justifyContent: "flex-end",
                  overflow: "hidden",
                  borderWidth: cur ? 2 : 0,
                  borderColor: c.ink,
                }}
              >
                <View
                  style={{
                    height: `${Math.round((v / max) * 100)}%`,
                    backgroundColor: ok ? c.green : c.teal,
                  }}
                />
                {/* Vạch mục tiêu */}
                <View
                  style={{
                    position: "absolute",
                    left: 0,
                    right: 0,
                    bottom: `${Math.round((goal / max) * 100)}%`,
                    height: 2,
                    backgroundColor: c.gold,
                    opacity: 0.7,
                  }}
                />
              </View>
              <Text
                style={[
                  type.smallM,
                  { color: cur ? c.ink : c.sub, fontSize: 12 },
                ]}
              >
                {k === today ? "Nay" : SHORT[parseKey(k).getDay()]}
              </Text>
            </Tap>
          );
        })}
      </View>
      <Text style={[type.small, { color: c.sub }]}>
        Bấm một cột để xem nhật ký ngày đó. Vạch vàng là mục tiêu.
      </Text>
    </View>
  );
}
