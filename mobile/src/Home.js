import { useState } from 'react';
import { ScrollView, Text, TextInput, View } from 'react-native';
import { Button, Eclipse } from './Parts';
import { colours, styles } from './theme';
import { endSession, focusToday, formatTime, lightToday, MAX_THINGS, SESSION_MINUTES, setThings, SITES, startSession } from './rules';

export default function Home({ state, change, now, openSite }) {
  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      {state.session ? <Session {...{ state, change, now }} /> : <Start {...{ state, change, now }} />}
      <View style={styles.stack}>
        <Text style={styles.heading}>Open without the feed</Text>
        <View style={styles.row}>{SITES.map((site) => <Button key={site.id} onPress={() => openSite(site)}>{site.name}</Button>)}</View>
      </View>
    </ScrollView>
  );
}

function Session({ state, change, now }) {
  const { name, start, end } = state.session;
  const left = Math.max(0, Math.ceil((end - now) / 1000));
  return (
    <View style={styles.stack}>
      <Eclipse light={Math.min(1, (now - start) / (end - start))} />
      <Text style={styles.heading}>{name}</Text>
      <Text style={styles.clock} accessibilityRole="timer">{`${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`}</Text>
      <Text style={styles.soft}>Put the phone down. It keeps counting.</Text>
      <Button onPress={() => change((old) => endSession(old, Date.now()))}>End session</Button>
    </View>
  );
}

function Start({ state, change, now }) {
  const [minutes, setMinutes] = useState(SESSION_MINUTES[0]);
  const [name, setName] = useState('');
  const add = () => { change((old) => setThings(old, [...old.things, name])); setName(''); };
  const focused = focusToday(state, now);
  return (
    <View style={styles.stack}>
      <Eclipse light={lightToday(state, now)} />
      <Text style={styles.title}>What gets your time?</Text>
      <Text style={styles.soft}>{focused >= 60 ? `${formatTime(focused)} for what matters today.` : 'Name up to three things. Tap one to give it time.'}</Text>
      {state.things.length > 0 && (
        <View style={styles.row}>{SESSION_MINUTES.map((value) => <Button key={value} on={value === minutes} onPress={() => setMinutes(value)}>{`${value} min`}</Button>)}</View>
      )}
      {state.things.map((thing) => (
        <View key={thing} style={styles.between}>
          <Button main style={{ flex: 1 }} onPress={() => change((old) => startSession(old, thing, minutes, Date.now()))}>{thing}</Button>
          <Text style={styles.soft}>{formatTime(state.given[thing] ?? 0)}</Text>
          <Button onPress={() => change((old) => setThings(old, old.things.filter((other) => other !== thing)))}>Remove</Button>
        </View>
      ))}
      {state.things.length < MAX_THINGS && (
        <View style={styles.between}>
          <TextInput style={[styles.input, { flex: 1 }]} value={name} onChangeText={setName} onSubmitEditing={add} maxLength={40} returnKeyType="done"
            placeholder="Something that matters" placeholderTextColor={colours.soft} accessibilityLabel="Something that matters" />
          <Button onPress={add}>Add</Button>
        </View>
      )}
    </View>
  );
}
