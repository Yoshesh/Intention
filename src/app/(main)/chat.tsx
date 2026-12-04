import { Redirect, Stack } from 'expo-router';
import { useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { sharedInterests } from '../../lib/matching';
import { useAppState } from '../../state/AppState';
import { colors, radius, space, type } from '../../theme';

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

  if (!profile || !currentMatch) return <Redirect href="/match" />;
  const messages = match.conversations[currentMatch.id] ?? [];

  const send = (body = text) => {
    sendMessage(body);
    setText('');
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['bottom']}>
      <Stack.Screen options={{ title: currentMatch.firstName }} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={100}>
        <FlatList
          ref={list}
          data={messages}
          keyExtractor={(m) => m.id}
          contentContainerStyle={{ padding: space.lg, gap: space.sm, flexGrow: 1 }}
          onContentSizeChange={() => list.current?.scrollToEnd({ animated: true })}
          ListEmptyComponent={
            <View style={s.empty}>
              <Text style={[type.heading, { textAlign: 'center' }]}>Say something real</Text>
              <Text style={[type.small, { textAlign: 'center', marginBottom: space.lg }]}>
                You and {currentMatch.firstName} were matched because you want the same things. Start with a question that matters.
              </Text>
              {starters(profile.interests, currentMatch.interests).map((q) => (
                <Pressable key={q} style={s.starter} onPress={() => setText(q)} accessibilityRole="button">
                  <Text style={type.body}>{q}</Text>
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
            placeholder={`Message ${currentMatch.firstName}`}
            placeholderTextColor={colors.muted}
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
            <Text style={{ color: colors.primaryText, fontWeight: '700' }}>Send</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  empty: { flex: 1, justifyContent: 'center', gap: space.sm, paddingHorizontal: space.md },
  starter: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: space.lg },
  bubble: { maxWidth: '80%', paddingHorizontal: space.lg, paddingVertical: space.md, borderRadius: 18 },
  mine: { alignSelf: 'flex-end', backgroundColor: colors.primary, borderBottomRightRadius: 4 },
  theirs: { alignSelf: 'flex-start', backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderBottomLeftRadius: 4 },
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: space.sm, padding: space.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  input: { flex: 1, minHeight: 44, maxHeight: 120, borderRadius: 22, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, paddingHorizontal: space.lg, paddingTop: 12, paddingBottom: 12, fontSize: 16, color: colors.ink },
  send: { height: 44, paddingHorizontal: space.lg, borderRadius: 22, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
});
