import { Redirect, Stack } from 'expo-router';
import { useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { sharedInterests } from '../../lib/matching';
import { Portrait } from '../../components/Portrait';
import { useAppState } from '../../state/AppState';
import { colors, fonts, radius, space, type } from '../../theme';

/** Conversation starters that go deeper than "hey". */
function starters(mine: string[], theirs: string[]): string[] {
  const shared = sharedInterests(mine, theirs);
  const out = shared.slice(0, 2).map((i) => `What got you into ${i.toLowerCase()}?`);
  out.push('What does a perfect Sunday look like for you?', 'What are you hoping to build with someone?');
  return out.slice(0, 3);
}

export default function Chat() {
  const { profile, currentMatch, match, sendMessage } = useAppState();
  const [text, setText] = useState('');
  const list = useRef<FlatList>(null);

  if (!profile || !currentMatch) return <Redirect href="/matches" />;
  const messages = match.conversations[currentMatch.id] ?? [];

  const send = (body = text) => {
    sendMessage(body);
    setText('');
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['bottom']}>
      <Stack.Screen
        options={{
          headerTitle: () => (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
              <Portrait id={currentMatch.id} gender={currentMatch.gender} photo={currentMatch.photos?.[0]} size={32} shape="circle" />
              <Text style={{ fontFamily: fonts.serif, fontSize: 19, color: colors.ink }}>{currentMatch.firstName}</Text>
            </View>
          ),
        }}
      />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={100}>
        <FlatList
          ref={list}
          data={messages}
          keyExtractor={(m) => m.id}
          contentContainerStyle={{ padding: space.lg, gap: space.sm, flexGrow: 1 }}
          onContentSizeChange={() => list.current?.scrollToEnd({ animated: true })}
          ListEmptyComponent={
            <View style={s.empty}>
              <Portrait id={currentMatch.id} gender={currentMatch.gender} photo={currentMatch.photos?.[0]} size={88} shape="circle" style={{ alignSelf: 'center', marginBottom: space.md }} />
              <Text style={[type.title, { textAlign: 'center', fontSize: 24 }]}>Say hello to {currentMatch.firstName}</Text>
              <Text style={[type.small, { textAlign: 'center', marginBottom: space.lg }]}>
                Not sure where to start? Tap one of these, then make it yours.
              </Text>
              {starters(profile.interests, currentMatch.interests).map((q) => (
                <Pressable key={q} style={s.starter} onPress={() => setText(q)} accessibilityRole="button">
                  <Text style={[type.body, { color: colors.ink }]}>{q}</Text>
                </Pressable>
              ))}
            </View>
          }
          renderItem={({ item }) => (
            <View style={[s.bubble, item.fromMe ? s.mine : s.theirs]}>
              <Text style={[type.body, item.fromMe && { color: colors.primaryText }]}>{item.text}</Text>
            </View>
          )}
        />
        <View style={s.composer}>
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder="Write something kind…"
            placeholderTextColor={colors.faint}
            style={s.input}
            multiline
            maxLength={1000}
          />
          <Pressable
            onPress={() => send()}
            disabled={!text.trim()}
            style={[s.send, !text.trim() && { opacity: 0.4 }]}
            accessibilityRole="button"
            accessibilityLabel="Send message"
          >
            <Text style={{ color: colors.primaryText, fontFamily: fonts.sansBold, fontSize: 18 }}>↑</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  empty: { flex: 1, justifyContent: 'center', gap: space.sm, paddingHorizontal: space.md },
  starter: { backgroundColor: colors.primarySoft, borderRadius: radius.md, paddingVertical: space.md, paddingHorizontal: space.lg },
  bubble: { maxWidth: '80%', paddingHorizontal: space.lg, paddingVertical: space.md, borderRadius: 22 },
  mine: { alignSelf: 'flex-end', backgroundColor: colors.primary, borderBottomRightRadius: 6 },
  theirs: { alignSelf: 'flex-start', backgroundColor: colors.card, borderBottomLeftRadius: 6 },
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: space.sm, paddingHorizontal: space.md, paddingVertical: space.sm },
  input: { flex: 1, minHeight: 46, maxHeight: 120, borderRadius: 23, backgroundColor: colors.card, paddingHorizontal: space.lg, paddingTop: 13, paddingBottom: 13, fontFamily: fonts.sans, fontSize: 16, color: colors.ink },
  send: { width: 46, height: 46, borderRadius: 23, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
});
