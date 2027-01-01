import { useEffect, useRef, useState } from 'react';
import { BackHandler, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { WebView } from 'react-native-webview';
import Question from './Question';
import { styles } from './theme';
import { betterAddress, browse, decide, isBrowsing } from './rules';
import { browsingScript, pageScript } from './page';

/** One site inside the app. Nothing loads until you say what you came for. */
export default function Site({ site, state, change, now, close }) {
  const web = useRef(null);
  const [address, setAddress] = useState(null);
  const [asking, setAsking] = useState(true);
  const [canGoBack, setCanGoBack] = useState(false);
  const browsing = isBrowsing(state, site.id, now);

  useEffect(() => { web.current?.injectJavaScript(browsingScript(browsing)); }, [browsing]);

  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      if (canGoBack && !asking) web.current?.goBack();
      else close();
      return true;
    });
    return () => back.remove();
  }, [canGoBack, asking, close]);

  // A new key for each visit makes the same address load again when it is asked for twice.
  const go = (url) => { setAddress({ url, visit: Date.now() }); setAsking(false); };

  function shouldLoad({ url, isTopFrame = true }) {
    if (!isTopFrame) return true;
    const answer = decide(site, url);
    if (answer === 'outside') Linking.openURL(url).catch(() => {});
    return answer === 'ask' || answer === 'open'; // A feed may load, because its page covers itself.
  }

  function onMessage({ nativeEvent }) {
    let page;
    try { page = JSON.parse(nativeEvent.data); } catch { return; }
    if (typeof page?.url !== 'string' || decide(site, page.url) === 'refuse') return;
    const better = betterAddress(site, page.url);
    if (better) go(better);
    else setAsking(page.ask === true);
  }

  return (
    <View style={styles.page}>
      <View style={styles.page}>
        {address && (
          <WebView key={address.visit} ref={web} source={{ uri: address.url }} style={styles.page}
            injectedJavaScriptBeforeContentLoaded={pageScript(site, browsing)} injectedJavaScript={pageScript(site, browsing)}
            onShouldStartLoadWithRequest={shouldLoad} onMessage={onMessage} onNavigationStateChange={(page) => setCanGoBack(page.canGoBack)}
            originWhitelist={['http://*', 'https://*', 'about:*']} setSupportMultipleWindows={false}
            allowsInlineMediaPlayback allowsFullscreenVideo mediaPlaybackRequiresUserAction sharedCookiesEnabled pullToRefreshEnabled />
        )}
        {asking && !browsing && (
          <View style={StyleSheet.absoluteFill}>
            <Question {...{ site, state, now, go }} onBrowse={() => { change((old) => browse(old, site.id, Date.now())); go(site.origin + (FEED[site.id] ?? '/')); }} />
          </View>
        )}
      </View>
      <View style={styles.bar}>
        <Tab onPress={() => (canGoBack && !asking ? web.current?.goBack() : close())}>Back</Tab>
        <Text style={styles.soft}>{browsing ? `${Math.ceil((state.browsing.until - now) / 60_000)} min of browsing` : site.name}</Text>
        <Tab onPress={close}>Close</Tab>
      </View>
    </View>
  );
}

/** Feeds that don't live at the site's front page. */
const FEED = { x: '/home', linkedin: '/feed/' };

const Tab = ({ children, onPress }) => (
  <Pressable accessibilityRole="button" onPress={onPress} style={styles.barButton}><Text style={styles.label}>{children}</Text></Pressable>
);
