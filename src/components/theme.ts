import { StyleSheet } from 'react-native';

export const colors = {
  background: '#FFF9F3',
  card: '#FFFFFF',
  text: '#2B2118',
  muted: '#7A6A5C',
  border: '#E8DCCF',
  accent: '#C4552D',
  accentText: '#FFFFFF',
  danger: '#B3261E',
};

export const shared = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: 16, paddingBottom: 48 },
  heading: { fontSize: 18, fontWeight: '700', color: colors.text, marginTop: 20, marginBottom: 8 },
  label: { fontSize: 14, fontWeight: '600', color: colors.muted, marginBottom: 4 },
  input: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    color: colors.text,
  },
  button: {
    backgroundColor: colors.accent,
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  buttonText: { color: colors.accentText, fontSize: 16, fontWeight: '600' },
  linkText: { color: colors.accent, fontSize: 16, fontWeight: '600' },
});
