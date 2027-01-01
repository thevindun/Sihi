import { useState } from 'react';
import { ScrollView, Text, TextInput, View } from 'react-native';
import { Button } from './Parts';
import { colours, styles } from './theme';
import { BROWSE_MINUTES, browsesLeft, linksOf, searchUrl, signInUrl } from './rules';

/** Stands where the feed would be. */
export default function Question({ site, state, now, go, onBrowse }) {
  const [query, setQuery] = useState('');
  const search = () => { if (query.trim()) go(searchUrl(site, query.trim())); };
  const left = browsesLeft(state, now);
  const signIn = signInUrl(site);
  return (
    <ScrollView style={styles.page} contentContainerStyle={[styles.content, { paddingTop: 72 }]} keyboardShouldPersistTaps="handled">
      <Text style={styles.title}>What did you come for?</Text>
      <View style={styles.stack}>
        <TextInput style={styles.input} value={query} onChangeText={setQuery} onSubmitEditing={search} returnKeyType="search" autoCorrect={false}
          placeholder={`Search ${site.name}`} placeholderTextColor={colours.soft} accessibilityLabel={`Search ${site.name}`} />
        <Button main onPress={search}>Find it</Button>
      </View>
      <View style={styles.row}>
        {linksOf(site).map(([name, path]) => <Button key={name} onPress={() => go(site.origin + path)}>{name}</Button>)}
        {signIn && <Button onPress={() => go(signIn)}>Sign in</Button>}
      </View>
      {state.session
        ? <Text style={styles.soft}>{`${state.session.name} has your time right now.`}</Text>
        : left > 0
          ? <Button onPress={onBrowse}>{`Just browse for ${BROWSE_MINUTES} minutes (${left} left today)`}</Button>
          : <Text style={styles.soft}>That was the last browse for today. Search still works.</Text>}
    </ScrollView>
  );
}
