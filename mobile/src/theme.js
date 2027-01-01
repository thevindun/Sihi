import { StyleSheet } from 'react-native';

export const colours = { page: '#07080B', raised: '#16181E', line: '#FFFFFF1F', ink: '#F6F3EE', soft: '#A2A3AB', light: '#FFCF85', onLight: '#1D1305' };
const font = { regular: 'Geist_400Regular', medium: 'Geist_500Medium', bold: 'Geist_600SemiBold' };

export const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colours.page },
  content: { padding: 20, gap: 28, paddingBottom: 48 },
  stack: { gap: 12 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  title: { color: colours.ink, fontFamily: font.bold, fontSize: 36, lineHeight: 39, letterSpacing: -1.3 },
  clock: { color: colours.ink, fontFamily: font.bold, fontSize: 64, letterSpacing: -3, fontVariant: ['tabular-nums'] },
  heading: { color: colours.ink, fontFamily: font.bold, fontSize: 18, letterSpacing: -0.4 },
  text: { color: colours.ink, fontFamily: font.regular, fontSize: 16, lineHeight: 23 },
  soft: { color: colours.soft, fontFamily: font.regular, fontSize: 15, lineHeight: 21 },
  button: { minHeight: 46, paddingHorizontal: 16, justifyContent: 'center', alignItems: 'center', borderRadius: 12, borderWidth: 1, borderColor: colours.line, backgroundColor: colours.raised },
  buttonOn: { borderColor: '#FFCF8580', backgroundColor: '#FFCF851F' },
  buttonMain: { borderColor: colours.light, backgroundColor: colours.light },
  label: { color: colours.ink, fontFamily: font.medium, fontSize: 16 },
  labelMain: { color: colours.onLight, fontFamily: font.bold },
  input: { minHeight: 50, paddingHorizontal: 15, borderRadius: 12, borderWidth: 1, borderColor: colours.line, backgroundColor: '#FFFFFF0A', color: colours.ink, fontFamily: font.regular, fontSize: 17 },
  bar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 6, borderTopWidth: 1, borderColor: colours.line, backgroundColor: colours.page },
  barButton: { minWidth: 64, minHeight: 44, justifyContent: 'center', alignItems: 'center' },
});
