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
  // Diffs: line tint, stronger tint behind changed words, marker and number colour, edge bar.
  addBg: '#e4f5e8',
  delBg: '#fdeaea',
  addWord: '#a6dfb4',
  delWord: '#f6b9b9',
  addFg: '#14622c',
  delFg: '#a11d22',
  addBar: '#1f7a3a',
  delBar: '#cf3a3f',
  // Changes that carry no new meaning.
  quietBg: '#f6f6f6',
  quietBar: '#c9c9c9',
  // Darker syntax colours, so code stays readable on the tints.
  diffKeyword: '#1f47b0',
  diffString: '#2f4d39',
  diffQuiet: '#4a4a4a',
  chipBg: '#f3f5ff',
  chipLine: '#dfe4f7',
  chipFg: '#3451b2',
  // The outline around an author badge on an inbox row.
  badgeLine: '#d4d4d4',
  btn: '#111111',
  btnText: '#ffffff',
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
