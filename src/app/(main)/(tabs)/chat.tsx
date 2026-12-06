import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect, useNavigation } from 'expo-router';
import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Portrait } from '../../../components/Portrait';
import { SafetySheet } from '../../../components/SafetySheet';
import { Button } from '../../../components/ui';
import { apiEnabled } from '../../../lib/api';
import { sharedInterests } from '../../../lib/matching';
import { quietNudge } from '../../../lib/nudge';
import { useAppState } from '../../../state/AppState';
import { colors, fonts, radius, space, type } from '../../../theme';

/** Conversation starters that go deeper than "hey". */
function starters(mine: string[], theirs: string[]): string[] {
  const shared = sharedInterests(mine, theirs);
  const out = shared.slice(0, 2).map((i) => `What got you into ${i.toLowerCase()}?`);
  out.push('What does a perfect Sunday look like for you?', 'What are you hoping to build with someone?');
  return out.slice(0, 3);
}

/** The Chat tab: your conversation with today's match. */
export default function Chat() {
  const { profile, currentMatch, match, sendMessage, choosing, refreshMessages } = useAppState();
  const [text, setText] = useState('');
  const [safetyFor, setSafetyFor] = useState<{
    id: string;
    firstName: string;
  } | null>(null);

  // With a server, new messages are fetched every few seconds while the chat is open.
  useFocusEffect(
    useCallback(() => {
      if (!apiEnabled) return;
      refreshMessages();
      const timer = setInterval(refreshMessages, 4000);
      return () => clearInterval(timer);
    }, [refreshMessages]),
  );
  const list = useRef<FlatList>(null);
  const navigation = useNavigation();

  // The header shows who you're talking to.
  useLayoutEffect(() => {
    navigation.setOptions({
      headerTitle: currentMatch
        ? () => (
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: space.sm,
              }}
            >
              <Portrait id={currentMatch.id} gender={currentMatch.gender} photo={currentMatch.photos?.[0]} size={32} shape="square" />
              <Text
                style={{
                  fontFamily: fonts.serif,
                  fontSize: 21,
                  color: colors.ink,
                }}
              >
                {currentMatch.firstName}
              </Text>
            </View>
          )
        : 'Chat',
      headerRight: currentMatch
        ? () => (
            <Pressable
              onPress={() =>
                setSafetyFor({
                  id: currentMatch.id,
                  firstName: currentMatch.firstName,
                })
              }
              hitSlop={10}
              style={{ paddingHorizontal: space.lg }}
              accessibilityRole="button"
              accessibilityLabel={`Report or block ${currentMatch.firstName}`}
            >
              <Ionicons name="shield-outline" size={20} color={colors.faint} />
            </Pressable>
          )
        : undefined,
    });
  }, [navigation, currentMatch]);

  const safety = safetyFor ? <SafetySheet visible person={safetyFor} onClose={() => setSafetyFor(null)} /> : null;

  if (!profile) return null;
  if (!currentMatch) {
    return (
      <>
        {safety}
        <View
          style={[
            s.empty,
            {
              backgroundColor: colors.bg,
              alignItems: 'center',
              paddingHorizontal: space.xl,
            },
          ]}
        >
          <Ionicons name="chatbubbles-outline" size={44} color={colors.gold} />
          <Text style={[type.title, { textAlign: 'center', fontSize: 26 }]}>{choosing ? 'Finding someone for you…' : 'No one to talk to yet'}</Text>
          <Text style={[type.small, { textAlign: 'center', marginBottom: space.lg }]}>
            {match.unmatchedToday ? 'Your next person arrives tomorrow. Your chat with them will be here.' : 'When you have a match, your conversation will be here.'}
          </Text>
          <Button title="Go to Matches" variant="soft" onPress={() => router.navigate('/matches')} style={{ alignSelf: 'stretch' }} />
        </View>
      </>
    );
  }
  const messages = match.conversations[currentMatch.id] ?? [];
  const nudge = quietNudge(messages, currentMatch.firstName);

  const send = (body = text) => {
    sendMessage(body);
    setText('');
  };

  // The sheet sits in the same place in both layouts, so it keeps its step when blocking ends the chat.
  return (
    <>
      {safety}
      <View style={{ flex: 1, backgroundColor: colors.bg }}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={100}>
          <FlatList
            ref={list}
            data={messages}
            keyExtractor={(m) => m.id}
            contentContainerStyle={{
              padding: space.lg,
              gap: space.sm,
              flexGrow: 1,
            }}
            onContentSizeChange={() => list.current?.scrollToEnd({ animated: true })}
            ListEmptyComponent={
              <View style={s.empty}>
                <Portrait
                  id={currentMatch.id}
                  gender={currentMatch.gender}
                  photo={currentMatch.photos?.[0]}
                  size={88}
                  shape="square"
                  style={{ alignSelf: 'center', marginBottom: space.md }}
                />
                <Text style={[type.title, { textAlign: 'center', fontSize: 24 }]}>Say hello to {currentMatch.firstName}</Text>
                <Text style={[type.small, { textAlign: 'center', marginBottom: space.lg }]}>Not sure where to start? Tap one of these, then make it yours.</Text>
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
          {nudge ? (
            <View style={s.nudge}>
              <Ionicons name="time-outline" size={16} color={colors.gold} />
              <Text style={[type.small, { flex: 1, color: colors.muted }]}>{nudge}</Text>
            </View>
          ) : null}
          <View style={s.composer}>
            <TextInput value={text} onChangeText={setText} placeholder="Write something kind…" placeholderTextColor={colors.faint} style={s.input} multiline maxLength={1000} />
            <Pressable
              onPress={() => send()}
              disabled={!text.trim()}
              style={[s.send, !text.trim() && { opacity: 0.4 }]}
              accessibilityRole="button"
              accessibilityLabel="Send message"
            >
              <Text
                style={{
                  color: colors.primaryText,
                  fontFamily: fonts.sansBold,
                  fontSize: 18,
                }}
              >
                ↑
              </Text>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </View>
    </>
  );
}

const s = StyleSheet.create({
  empty: {
    flex: 1,
    justifyContent: 'center',
    gap: space.sm,
    paddingHorizontal: space.md,
  },
  starter: {
    backgroundColor: 'transparent',
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.goldLine,
    paddingVertical: space.md,
    paddingHorizontal: space.lg,
  },
  bubble: {
    maxWidth: '80%',
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    borderRadius: radius.lg,
  },
  mine: {
    alignSelf: 'flex-end',
    backgroundColor: colors.primary,
    borderBottomRightRadius: 4,
  },
  theirs: {
    alignSelf: 'flex-start',
    backgroundColor: colors.card,
    borderBottomLeftRadius: 4,
    borderWidth: 1,
    borderColor: colors.border,
  },
  nudge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    marginHorizontal: space.md,
    marginBottom: space.xs,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.goldLine,
  },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: space.sm,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
  },
  input: {
    flex: 1,
    minHeight: 46,
    maxHeight: 120,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    paddingHorizontal: space.lg,
    paddingTop: 13,
    paddingBottom: 13,
    fontFamily: fonts.sans,
    fontSize: 16,
    color: colors.ink,
  },
  send: {
    width: 46,
    height: 46,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
