import {
  RedHatDisplay_400Regular,
  RedHatDisplay_500Medium,
  RedHatDisplay_700Bold,
  useFonts,
} from '@expo-google-fonts/red-hat-display';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import React, { useState } from 'react';
import { KeyboardAvoidingView, LayoutAnimation, Platform, Text, useColorScheme, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import History from './src/screens/History';
import Settings from './src/screens/Settings';
import Today from './src/screens/Today';
import Water from './src/screens/Water';
import { StoreProvider, todayKey, useStore } from './src/store';
import { FadeIn, IconName, Tap, type, usePalette } from './src/theme';

const TABS: { id: Tab; label: string; icon: IconName; iconOn: IconName }[] = [
  { id: 'today', label: 'Hôm nay', icon: 'barbell-outline', iconOn: 'barbell' },
  { id: 'water', label: 'Uống nước', icon: 'water-outline', iconOn: 'water' },
  { id: 'history', label: 'Lịch sử', icon: 'calendar-outline', iconOn: 'calendar' },
  { id: 'settings', label: 'Cài đặt', icon: 'person-outline', iconOn: 'person' },
];
type Tab = 'today' | 'water' | 'history' | 'settings';

function Dock({ tab, onChange }: { tab: Tab; onChange: (t: Tab) => void }) {
  const c = usePalette();
  const insets = useSafeAreaInsets();
  return (
    <View
      pointerEvents="box-none"
      style={{ position: 'absolute', left: 0, right: 0, bottom: Math.max(insets.bottom, 12), alignItems: 'center' }}
    >
      <View
        style={{
          flexDirection: 'row',
          gap: 8,
          padding: 8,
          borderRadius: 40,
          backgroundColor: c.dock,
          shadowColor: '#000',
          shadowOpacity: 0.25,
          shadowRadius: 20,
          shadowOffset: { width: 0, height: 10 },
          elevation: 12,
        }}
      >
        {TABS.map((t) => {
          const on = tab === t.id;
          return (
            <Tap
              key={t.id}
              accessibilityLabel={t.label}
              onPress={() => onChange(t.id)}
              style={{
                height: 56,
                minWidth: 56,
                borderRadius: 28,
                paddingHorizontal: on ? 20 : 0,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                backgroundColor: on ? '#FFFFFF' : c.dockItem,
              }}
            >
              <Ionicons name={on ? t.iconOn : t.icon} size={22} color={on ? '#121614' : '#C9CFCB'} />
              {on && <Text style={[type.bodyM, { color: '#121614' }]}>{t.label}</Text>}
            </Tap>
          );
        })}
      </View>
    </View>
  );
}

function Main() {
  const c = usePalette();
  const { ready } = useStore();
  const [tab, setTab] = useState<Tab>('today');
  const [date, setDate] = useState(todayKey());

  const go = (t: Tab) => {
    LayoutAnimation.configureNext(LayoutAnimation.create(260, 'easeInEaseOut', 'opacity'));
    if (t === 'today' && tab === 'today') setDate(todayKey());
    setTab(t);
  };

  if (!ready) return <View style={{ flex: 1, backgroundColor: c.bg }} />;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={['top', 'left', 'right']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <FadeIn key={tab} style={{ flex: 1, width: '100%', maxWidth: 640, alignSelf: 'center' }}>
          {tab === 'today' && <Today date={date} setDate={setDate} />}
          {tab === 'water' && <Water />}
          {tab === 'history' && (
            <History
              open={(k) => {
                setDate(k);
                go('today');
              }}
            />
          )}
          {tab === 'settings' && <Settings />}
        </FadeIn>
      </KeyboardAvoidingView>
      <Dock tab={tab} onChange={go} />
    </SafeAreaView>
  );
}

export default function App() {
  const scheme = useColorScheme();
  const [fontsLoaded] = useFonts({ RedHatDisplay_400Regular, RedHatDisplay_500Medium, RedHatDisplay_700Bold });
  return (
    <SafeAreaProvider>
      <StoreProvider>
        <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
        {fontsLoaded ? <Main /> : <View style={{ flex: 1, backgroundColor: scheme === 'dark' ? '#0E1210' : '#E3ECE2' }} />}
      </StoreProvider>
    </SafeAreaProvider>
  );
}
