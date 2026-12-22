import type { TextStyle } from 'react-native';
// Colour and type tokens (light theme only).
export const c = {
  bg: '#ffffff',
  fg: '#111111',
  fg2: '#3d3d3d',
  muted: '#6b6b6b',
  faint: '#8e8e8e',
  line: '#e6e6e6',
  line2: '#efefef',
  surface: '#fafafa',
  track: '#f2f2f2',
  accent: '#2f5bd3',
  selBg: '#f0f3fd',
  addBg: '#f2f7f3',
  delBg: '#faf2f2',
  addFg: '#4f7d5b',
  delFg: '#a35a5a',
  chipBg: '#f3f5ff',
  chipLine: '#dfe4f7',
  chipFg: '#3451b2',
  btn: '#111111',
  btnText: '#ffffff',
  syntaxString: '#4f6f58',
  syntaxComment: '#a3a3a3',
} as const;

export const font = {
  ui: 'Inter_400Regular',
  uiMedium: 'Inter_500Medium',
  uiSemi: 'Inter_600SemiBold',
  uiBold: 'Inter_700Bold',
  mono: 'JetBrainsMono_400Regular',
  monoMedium: 'JetBrainsMono_500Medium',
} as const;

// JetBrains Mono joins >=, => and != into single glyphs through its contextual alternates ('calt').
// Turning that feature off keeps every typed character separate, which code review needs.
// Native and web both accept this; the other ligature switches do nothing for this font.
export const monoFeatures: NonNullable<TextStyle['fontVariant']> = ['no-contextual'];

export const gutter = 20;
