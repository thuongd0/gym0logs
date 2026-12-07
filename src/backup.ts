import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import type { State } from './store';

const pad = (n: number) => String(n).padStart(2, '0');

/** Xuất toàn bộ dữ liệu ra file .json rồi mở bảng chia sẻ (lưu vào Files, gửi qua Zalo, AirDrop...). */
export async function exportBackup(state: State): Promise<string> {
  const d = new Date();
  const name = `gymlog-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}.json`;
  const json = JSON.stringify({ app: 'gymlog', version: 1, exportedAt: d.toISOString(), ...state }, null, 1);

  if (Platform.OS === 'web') {
    const blob = new Blob([json], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    return `Đã tải xuống ${name}.`;
  }

  const file = new File(Paths.cache, name);
  file.create({ overwrite: true });
  await file.write(json);
  if (!(await Sharing.isAvailableAsync())) return 'Máy này không mở được bảng chia sẻ.';
  await Sharing.shareAsync(file.uri, { mimeType: 'application/json', UTI: 'public.json', dialogTitle: 'Lưu bản sao lưu GymLog' });
  return `Đã tạo ${name}. Chọn "Lưu vào Tệp" để giữ bản sao lưu.`;
}

export type Picked = { state: State; days: number; trained: number; body: number; exportedAt?: string };

/** Chọn file .json và kiểm tra có đúng là bản sao lưu GymLog không. Trả về null khi người dùng huỷ. */
export async function pickBackup(): Promise<Picked | null> {
  const res = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'public.json', '*/*'], copyToCacheDirectory: true });
  if (res.canceled || !res.assets?.length) return null;
  const asset = res.assets[0];

  const text = Platform.OS === 'web' && asset.file ? await asset.file.text() : await new File(asset.uri).text();
  let raw: any;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error('File này không phải JSON hợp lệ.');
  }
  if (!raw || typeof raw !== 'object' || typeof raw.days !== 'object' || raw.days === null) {
    throw new Error('File này không phải bản sao lưu của GymLog.');
  }

  const state: State = {
    days: raw.days,
    body: Array.isArray(raw.body) ? raw.body : [],
    settings: raw.settings && typeof raw.settings === 'object' ? raw.settings : {},
    workouts: raw.workouts,
  } as State;
  const keys = Object.keys(state.days);
  const trained = keys.filter((k) => {
    const d = state.days[k];
    return d?.checkin || Object.values(d?.sets || {}).some((s) => Array.isArray(s) && s.some((x) => x?.done));
  }).length;
  return { state, days: keys.length, trained, body: state.body.length, exportedAt: raw.exportedAt };
}
