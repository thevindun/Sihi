import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, KeyboardAvoidingView, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Geist_400Regular, Geist_500Medium, Geist_600SemiBold, useFonts } from '@expo-google-fonts/geist';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import Home from './Home';
import Site from './Site';
import { styles } from './theme';
import { EMPTY, endSession } from './rules';

const KEY = 'sihi';

/** Closes a session whose time is up, also when it ran out while the app was closed. */
const settle = (state) => (state?.session?.end <= Date.now() ? endSession(state, Date.now()) : state);

export default function App() {
  const [state, setState] = useState(null);
  const [now, setNow] = useState(Date.now);
  const [site, setSite] = useState(null);
  const [fontsReady, fontError] = useFonts({ Geist_400Regular, Geist_500Medium, Geist_600SemiBold });
  const loaded = useRef(false);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((text) => setState(settle({ ...EMPTY, ...JSON.parse(text ?? '{}') })))
      .catch(() => setState(EMPTY));
  }, []);

  useEffect(() => {
    if (!state) return;
    if (loaded.current) AsyncStorage.setItem(KEY, JSON.stringify(state)).catch(() => {});
    loaded.current = true;
  }, [state]);

  // One clock for the whole app. It only runs while something is counting down.
  const counting = Boolean(state?.session || state?.browsing?.until > now);
  useEffect(() => {
    const tick = () => { setNow(Date.now()); setState(settle); };
    const wake = AppState.addEventListener('change', tick);
    const timer = counting ? setInterval(tick, 1000) : null;
    return () => { wake.remove(); clearInterval(timer); };
  }, [counting]);

  const change = useCallback((next) => { setState(next); setNow(Date.now()); }, []);

  const close = useCallback(() => setSite(null), []);

  if (!state || (!fontsReady && !fontError)) return null;
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <SafeAreaView style={styles.page}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          {site ? <Site key={site.id} {...{ site, state, change, now, close }} /> : <Home {...{ state, change, now }} openSite={setSite} />}
        </KeyboardAvoidingView>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
