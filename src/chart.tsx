import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Text, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { type, usePalette } from './theme';

export type Pt = { label: string; y: number };

const AnimatedPath = Animated.createAnimatedComponent(Path);

/** Đường cong mượt qua các điểm (Catmull-Rom chuyển sang Bezier). */
function curve(p: { x: number; y: number }[]) {
  if (p.length === 1) return `M${p[0].x},${p[0].y}`;
  let d = `M${p[0].x},${p[0].y}`;
  for (let i = 0; i < p.length - 1; i++) {
    const p0 = p[i - 1] ?? p[i];
    const p1 = p[i];
    const p2 = p[i + 1];
    const p3 = p[i + 2] ?? p2;
    const t = 0.18;
    const c1x = p1.x + (p2.x - p0.x) * t;
    const c1y = p1.y + (p2.y - p0.y) * t;
    const c2x = p2.x - (p3.x - p1.x) * t;
    const c2y = p2.y - (p3.y - p1.y) * t;
    d += ` C${c1x},${c1y} ${c2x},${c2y} ${p2.x},${p2.y}`;
  }
  return d;
}

const nice = (n: number) => (Math.abs(n) >= 100 ? Math.round(n) : Math.round(n * 10) / 10);

/**
 * Biểu đồ đường có vùng tô nhạt, tự vẽ dần khi xuất hiện.
 * `compact` dùng làm sparkline: không nhãn, không chấm.
 */
export function LineChart({
  data,
  color,
  height = 170,
  unit = '',
  compact = false,
}: {
  data: Pt[];
  color?: string;
  height?: number;
  unit?: string;
  compact?: boolean;
}) {
  const c = usePalette();
  const stroke = color ?? c.green;
  const [w, setW] = useState(0);
  const draw = useRef(new Animated.Value(0)).current;
  const key = data.map((d) => d.y).join(',');

  useEffect(() => {
    draw.setValue(0);
    Animated.timing(draw, { toValue: 1, duration: 900, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [key, w, draw]);

  const padTop = compact ? 4 : 18;
  const padBottom = compact ? 4 : 8;
  const padX = compact ? 3 : 8;
  const ys = data.map((d) => d.y);
  let min = Math.min(...ys);
  let max = Math.max(...ys);
  if (min === max) {
    min -= 1;
    max += 1;
  }
  const span = max - min;
  min -= span * 0.12;
  max += span * 0.12;

  const pts = data.map((d, i) => ({
    x: padX + (data.length === 1 ? (w - padX * 2) / 2 : (i / (data.length - 1)) * (w - padX * 2)),
    y: padTop + (1 - (d.y - min) / (max - min)) * (height - padTop - padBottom),
  }));
  const line = pts.length ? curve(pts) : '';
  const area = pts.length > 1 ? `${line} L${pts[pts.length - 1].x},${height} L${pts[0].x},${height} Z` : '';
  const len = pts.reduce((a, p, i) => (i ? a + Math.hypot(p.x - pts[i - 1].x, p.y - pts[i - 1].y) : 0), 0) * 1.25 + 1;
  const gid = `g${stroke.replace(/[^a-z0-9]/gi, '')}${compact ? 'c' : ''}`;
  const last = data[data.length - 1];

  return (
    <View>
      {!compact && last && (
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
          <Text style={[type.micro, { color: c.sub }]}>
            Thấp nhất {nice(Math.min(...ys))}
            {unit}
          </Text>
          <Text style={[type.micro, { color: c.sub }]}>
            Cao nhất {nice(Math.max(...ys))}
            {unit}
          </Text>
        </View>
      )}
      <View style={{ height }} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
        {w > 0 && pts.length > 0 && (
          <Svg width={w} height={height}>
            <Defs>
              <LinearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={stroke} stopOpacity={compact ? 0.18 : 0.25} />
                <Stop offset="1" stopColor={stroke} stopOpacity={0} />
              </LinearGradient>
            </Defs>
            {area ? <Path d={area} fill={`url(#${gid})`} /> : null}
            <AnimatedPath
              d={line}
              stroke={stroke}
              strokeWidth={compact ? 2.5 : 3.5}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
              strokeDasharray={`${len},${len}`}
              strokeDashoffset={draw.interpolate({ inputRange: [0, 1], outputRange: [len, 0] })}
            />
            {!compact &&
              pts.map((p, i) => (pts.length > 12 && i < pts.length - 1 ? null : (
                <Circle
                  key={i}
                  cx={p.x}
                  cy={p.y}
                  r={i === pts.length - 1 ? 6 : 3.5}
                  fill={i === pts.length - 1 ? stroke : c.card}
                  stroke={stroke}
                  strokeWidth={2.5}
                />
              )))}
            {compact && <Circle cx={pts[pts.length - 1].x} cy={pts[pts.length - 1].y} r={3.5} fill={stroke} />}
          </Svg>
        )}
      </View>
      {!compact && data.length > 1 && (
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }}>
          <Text style={[type.micro, { color: c.sub }]}>{data[0].label}</Text>
          <Text style={[type.micro, { color: c.sub }]}>{last.label}</Text>
        </View>
      )}
    </View>
  );
}
