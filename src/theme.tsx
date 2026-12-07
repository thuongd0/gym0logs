import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Platform,
  Pressable,
  PressableProps,
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  TextStyle,
  useColorScheme,
  View,
  ViewStyle,
} from 'react-native';

/*
 * Phong cách: nền xanh xô thơm dịu, thẻ trắng bo tròn lớn, số liệu cỡ lớn,
 * thanh điều hướng nổi màu tối. Font Red Hat Display.
 */
const light = {
  bg: '#E3ECE2',
  card: '#FFFFFF',
  soft: '#EEF3ED',
  ink: '#121614',
  sub: '#6C7570',
  faint: 'rgba(18,22,20,0.08)',
  green: '#3E9A1E',
  mint: '#D2EBC2',
  red: '#E0473C',
  teal: '#35AFC4',
  gold: '#C69C2E',
  pink: '#FBE2E6',
  sky: '#E1EFFA',
  dock: '#141716',
  sel: '#141716',
  onSel: '#FFFFFF',
  selSub: '#C9CFCB',
  dockItem: '#2A2E2C',
  onDock: '#FFFFFF',
};
const dark: typeof light = {
  bg: '#0E1210',
  card: '#181D1A',
  soft: '#222824',
  ink: '#EEF3EC',
  sub: '#8D978F',
  faint: 'rgba(238,243,236,0.08)',
  green: '#7BCB4F',
  mint: '#24361C',
  red: '#F0635A',
  teal: '#4CC3D6',
  gold: '#DDB548',
  pink: '#3A2126',
  sky: '#1C2C38',
  dock: '#000000',
  sel: '#EEF3EC',
  onSel: '#121614',
  selSub: '#5B625E',
  dockItem: '#1E2220',
  onDock: '#FFFFFF',
};
export type Palette = typeof light;

export function usePalette(): Palette {
  return useColorScheme() === 'dark' ? dark : light;
}

export const F = {
  regular: 'RedHatDisplay_400Regular',
  medium: 'RedHatDisplay_500Medium',
  bold: 'RedHatDisplay_700Bold',
};

export const type = {
  hero: { fontFamily: F.medium, fontSize: 84, lineHeight: 88, letterSpacing: -3 } as TextStyle,
  h1: { fontFamily: F.bold, fontSize: 34, lineHeight: 40, letterSpacing: -0.8 } as TextStyle,
  h2: { fontFamily: F.bold, fontSize: 22, lineHeight: 28, letterSpacing: -0.3 } as TextStyle,
  h3: { fontFamily: F.medium, fontSize: 18, lineHeight: 24 } as TextStyle,
  body: { fontFamily: F.regular, fontSize: 16, lineHeight: 22 } as TextStyle,
  bodyM: { fontFamily: F.medium, fontSize: 16, lineHeight: 22 } as TextStyle,
  small: { fontFamily: F.regular, fontSize: 14, lineHeight: 19 } as TextStyle,
  smallM: { fontFamily: F.medium, fontSize: 14, lineHeight: 19 } as TextStyle,
  micro: { fontFamily: F.regular, fontSize: 12, lineHeight: 16 } as TextStyle,
};

export type IconName = React.ComponentProps<typeof Ionicons>['name'];

export const tick = (kind: 'light' | 'medium' | 'success' = 'light') => {
  if (Platform.OS === 'web') return;
  try {
    if (kind === 'success') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    else Haptics.impactAsync(kind === 'medium' ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light);
  } catch {}
};

/** Pressable co nhẹ khi bấm, có rung. */
export function Tap({
  style,
  children,
  onPress,
  haptic = true,
  scaleTo = 0.96,
  ...rest
}: Omit<PressableProps, 'style' | 'children'> & {
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
  haptic?: boolean;
  scaleTo?: number;
}) {
  const s = useRef(new Animated.Value(1)).current;
  const to = (v: number) => Animated.spring(s, { toValue: v, useNativeDriver: true, speed: 40, bounciness: 6 }).start();
  // Thuộc tính bố cục phải nằm ở Pressable ngoài cùng thì flex mới có tác dụng
  const flat = (StyleSheet.flatten(style) || {}) as ViewStyle;
  const { flex, flexGrow, flexShrink, flexBasis, alignSelf, width, margin, marginTop, marginBottom, marginLeft, marginRight, marginHorizontal, marginVertical, ...innerStyle } = flat;
  const outer: ViewStyle = { flex, flexGrow, flexShrink, flexBasis, alignSelf, width, margin, marginTop, marginBottom, marginLeft, marginRight, marginHorizontal, marginVertical };
  Object.keys(outer).forEach((k) => (outer as Record<string, unknown>)[k] === undefined && delete (outer as Record<string, unknown>)[k]);
  return (
    <Pressable
      {...rest}
      style={outer}
      onPressIn={(e) => {
        to(scaleTo);
        rest.onPressIn?.(e);
      }}
      onPressOut={(e) => {
        to(1);
        rest.onPressOut?.(e);
      }}
      onPress={(e) => {
        if (haptic) tick();
        onPress?.(e);
      }}
    >
      <Animated.View style={[innerStyle, flex !== undefined ? { width: '100%', flexGrow: 1 } : width !== undefined ? { width: '100%' } : null, { transform: [{ scale: s }] }]}>
        {children}
      </Animated.View>
    </Pressable>
  );
}

/** Hiện dần + trượt nhẹ lên khi mount. */
export function FadeIn({ children, delay = 0, style }: { children: React.ReactNode; delay?: number; style?: StyleProp<ViewStyle> }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: 420, delay, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [v, delay]);
  return (
    <Animated.View
      style={[
        style,
        { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }] },
      ]}
    >
      {children}
    </Animated.View>
  );
}

/** Số chạy dần tới giá trị mới. */
export function useCountUp(target: number, ms = 700) {
  const [v, setV] = useState(target);
  const from = useRef(target);
  useEffect(() => {
    const start = Date.now();
    const a = from.current;
    let raf = 0;
    const step = () => {
      const t = Math.min(1, (Date.now() - start) / ms);
      const e = 1 - Math.pow(1 - t, 3);
      setV(a + (target - a) * e);
      if (t < 1) raf = requestAnimationFrame(step);
      else from.current = target;
    };
    raf = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(raf);
      from.current = target;
    };
  }, [target, ms]);
  return v;
}

export function Card({ children, style, tint }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; tint?: string }) {
  const c = usePalette();
  return <View style={[{ backgroundColor: tint ?? c.card, borderRadius: 28, padding: 20 }, style]}>{children}</View>;
}

/** Nút tròn chứa icon, kiểu nút back / chuông trong thiết kế. */
export function CircleBtn({
  icon,
  onPress,
  size = 52,
  bg,
  color,
  label,
}: {
  icon: IconName;
  onPress: () => void;
  size?: number;
  bg?: string;
  color?: string;
  label?: string;
}) {
  const c = usePalette();
  return (
    <Tap
      onPress={onPress}
      accessibilityLabel={label}
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: bg ?? c.card,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Ionicons name={icon} size={size * 0.42} color={color ?? c.ink} />
    </Tap>
  );
}

export function PillBtn({
  title,
  onPress,
  icon,
  kind = 'dark',
  style,
}: {
  title: string;
  onPress: () => void;
  icon?: IconName;
  kind?: 'dark' | 'light' | 'danger';
  style?: StyleProp<ViewStyle>;
}) {
  const c = usePalette();
  const bg = kind === 'dark' ? c.sel : kind === 'danger' ? c.red : c.soft;
  const fg = kind === 'light' ? c.ink : kind === 'dark' ? c.onSel : '#FFFFFF';
  return (
    <Tap
      onPress={onPress}
      style={[
        {
          backgroundColor: bg,
          borderRadius: 999,
          minHeight: 54,
          paddingHorizontal: 22,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
        },
        style,
      ]}
    >
      <Text style={[type.bodyM, { color: fg }]}>{title}</Text>
      {icon && <Ionicons name={icon} size={18} color={fg} />}
    </Tap>
  );
}

/** Nhãn chọn được (bo tròn). */
export function Chip({
  label,
  on,
  onPress,
  tint,
  style,
}: {
  label: string;
  on: boolean;
  onPress: () => void;
  tint?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const c = usePalette();
  return (
    <Tap
      onPress={onPress}
      style={[
        {
          paddingHorizontal: 18,
          minHeight: 44,
          borderRadius: 999,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: on ? c.sel : tint ?? c.card,
        },
        style,
      ]}
    >
      <Text style={[type.smallM, { color: on ? c.onSel : c.ink }]}>{label}</Text>
    </Tap>
  );
}

/** Thanh tiến độ chạy mượt tới giá trị mới. */
export function Bar({ value, color, track, height = 10 }: { value: number; color: string; track?: string; height?: number }) {
  const c = usePalette();
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(v, {
      toValue: Math.max(0, Math.min(1, value)),
      duration: 650,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [value, v]);
  return (
    <View style={{ height, borderRadius: height, backgroundColor: track ?? c.soft, overflow: 'hidden' }}>
      <Animated.View
        style={{
          height,
          borderRadius: height,
          backgroundColor: color,
          width: v.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }),
        }}
      />
    </View>
  );
}

/** Ô tick tròn, nảy nhẹ khi bật. */
export function CheckDot({ on, onPress, size = 40, label }: { on: boolean; onPress: () => void; size?: number; label?: string }) {
  const c = usePalette();
  const v = useRef(new Animated.Value(on ? 1 : 0)).current;
  useEffect(() => {
    Animated.spring(v, { toValue: on ? 1 : 0, useNativeDriver: true, speed: 18, bounciness: 12 }).start();
  }, [on, v]);
  return (
    <Tap
      onPress={() => {
        if (!on) tick('success');
        onPress();
      }}
      haptic={false}
      accessibilityLabel={label}
      style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: c.soft, alignItems: 'center', justifyContent: 'center' }}
    >
      <Animated.View
        style={{
          position: 'absolute',
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: c.green,
          alignItems: 'center',
          justifyContent: 'center',
          opacity: v,
          transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) }],
        }}
      >
        <Ionicons name="checkmark" size={size * 0.55} color="#FFFFFF" />
      </Animated.View>
    </Tap>
  );
}

/** Công tắc tự vẽ, trượt mượt. */
export function Toggle({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) {
  const c = usePalette();
  const v = useRef(new Animated.Value(on ? 1 : 0)).current;
  useEffect(() => {
    Animated.spring(v, { toValue: on ? 1 : 0, useNativeDriver: false, speed: 20, bounciness: 6 }).start();
  }, [on, v]);
  return (
    <Pressable
      onPress={() => {
        tick();
        onChange(!on);
      }}
      hitSlop={8}
    >
      <Animated.View
        style={{
          width: 52,
          height: 32,
          borderRadius: 16,
          padding: 3,
          backgroundColor: v.interpolate({ inputRange: [0, 1], outputRange: [c.soft, c.green] }),
        }}
      >
        <Animated.View
          style={{
            width: 26,
            height: 26,
            borderRadius: 13,
            backgroundColor: '#FFFFFF',
            transform: [{ translateX: v.interpolate({ inputRange: [0, 1], outputRange: [0, 20] }) }],
            shadowColor: '#000',
            shadowOpacity: 0.15,
            shadowRadius: 3,
            shadowOffset: { width: 0, height: 1 },
          }}
        />
      </Animated.View>
    </Pressable>
  );
}

export function IconBubble({ icon, bg, color, size = 48 }: { icon: IconName; bg?: string; color?: string; size?: number }) {
  const c = usePalette();
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: bg ?? c.card,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Ionicons name={icon} size={size * 0.46} color={color ?? c.ink} />
    </View>
  );
}

export function NumInput({
  value,
  onChange,
  placeholder,
  width,
  align = 'center',
  bg,
}: {
  value: string;
  onChange: (t: string) => void;
  placeholder: string;
  width?: number;
  align?: 'center' | 'right' | 'left';
  bg?: string;
}) {
  const c = usePalette();
  return (
    <TextInput
      value={value}
      onChangeText={(t) => onChange(t.replace(',', '.').replace(/[^0-9.]/g, ''))}
      placeholder={placeholder}
      placeholderTextColor={c.sub}
      keyboardType="decimal-pad"
      returnKeyType="done"
      selectTextOnFocus
      style={[
        type.h3,
        {
          height: 48,
          borderRadius: 16,
          backgroundColor: bg ?? c.soft,
          paddingHorizontal: 14,
          color: c.ink,
          textAlign: align,
        },
        width ? { width } : { flex: 1, minWidth: 0 },
      ]}
    />
  );
}
