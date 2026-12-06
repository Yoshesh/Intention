import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useAppState, type ReportReason } from '../state/AppState';
import { colors, fonts, radius, space, type } from '../theme';
import { Button, Field } from './ui';

const REASONS: { id: ReportReason; label: string }[] = [
  { id: 'fake', label: 'Fake profile or not who they say' },
  { id: 'inappropriate', label: 'Inappropriate messages or photos' },
  { id: 'harassment', label: 'Harassment or threats' },
  { id: 'underage', label: 'Might be under 18' },
  { id: 'scam', label: 'Scam or asking for money' },
  { id: 'other', label: 'Something else' },
];

type Stage = 'menu' | 'report' | 'block' | 'done';

/**
 * Report or block someone. Either one ends the match straight away (without the usual
 * "nobody new until tomorrow"), and they never see you again. A report also goes to us to review.
 */
export function SafetySheet({ visible, person, onClose }: { visible: boolean; person: { id: string; firstName: string }; onClose: () => void }) {
  const { report, block } = useAppState();
  const [stage, setStage] = useState<Stage>('menu');
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [doneText, setDoneText] = useState('');
  const name = person.firstName;

  const close = () => {
    setStage('menu');
    setReason(null);
    setDetails('');
    setError(null);
    onClose();
  };

  const run = async (action: () => Promise<string | null>, done: string) => {
    setBusy(true);
    setError(null);
    const failed = await action();
    setBusy(false);
    if (failed) return setError(failed);
    setDoneText(done);
    setStage('done');
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={close}>
      <Pressable style={s.backdrop} onPress={stage === 'done' ? close : undefined}>
        <Pressable style={s.sheet} onPress={() => {}}>
          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            {stage === 'menu' ? (
              <>
                <Text style={[type.title, { fontSize: 24 }]}>Your safety</Text>
                <Text style={[type.body, s.muted]}>If something about {name} doesn't feel right, you don't need to explain it to them.</Text>
                <Button title={`Report ${name}`} variant="danger" onPress={() => setStage('report')} />
                <Button title={`Block ${name}`} variant="secondary" onPress={() => setStage('block')} style={{ marginTop: space.sm }} />
                <Button title="Cancel" variant="ghost" onPress={close} style={{ marginTop: space.xs }} />
              </>
            ) : null}

            {stage === 'report' ? (
              <>
                <Text style={[type.title, { fontSize: 24 }]}>Report {name}</Text>
                <Text style={[type.body, s.muted]}>We'll look into it. {name} won't know who reported them, and you won't see each other again.</Text>
                <View style={{ gap: space.sm, marginBottom: space.lg }}>
                  {REASONS.map((r) => (
                    <Pressable
                      key={r.id}
                      onPress={() => setReason(r.id)}
                      style={[s.reason, reason === r.id && s.reasonOn]}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: reason === r.id }}
                    >
                      <View style={[s.dot, reason === r.id && s.dotOn]} />
                      <Text style={[s.reasonText, reason === r.id && { color: colors.gold }]}>{r.label}</Text>
                    </Pressable>
                  ))}
                </View>
                <Field label="Anything else we should know? (optional)" value={details} onChangeText={setDetails} multiline maxLength={1000} placeholder="What happened" />
                {error ? <Text style={s.error}>{error}</Text> : null}
                <Button
                  title="Send report"
                  variant="danger"
                  disabled={!reason || busy}
                  onPress={() => reason && run(() => report(person.id, reason, details.trim()), `Thank you for telling us. We'll review it, and you won't see ${name} again.`)}
                />
                <Button title="Back" variant="ghost" onPress={() => setStage('menu')} style={{ marginTop: space.xs }} />
              </>
            ) : null}

            {stage === 'block' ? (
              <>
                <Text style={[type.title, { fontSize: 24 }]}>Block {name}?</Text>
                <Text style={[type.body, s.muted]}>Your conversation ends now and you'll never be matched again. {name} isn't told you blocked them.</Text>
                {error ? <Text style={s.error}>{error}</Text> : null}
                <Button title={`Block ${name}`} variant="danger" disabled={busy} onPress={() => run(() => block(person.id), `${name} is blocked. You won't see each other again.`)} />
                <Button title="Back" variant="ghost" onPress={() => setStage('menu')} style={{ marginTop: space.xs }} />
              </>
            ) : null}

            {stage === 'done' ? (
              <>
                <Text style={[type.title, { fontSize: 24 }]}>Done</Text>
                <Text style={[type.body, s.muted]}>{doneText}</Text>
                <Button title="Close" onPress={close} />
              </>
            ) : null}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const s = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.72)', justifyContent: 'center', padding: space.lg },
  sheet: { backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.goldLine, padding: space.xl, maxWidth: 440, width: '100%', alignSelf: 'center', maxHeight: '90%' },
  muted: { color: colors.muted, marginTop: space.sm, marginBottom: space.lg },
  reason: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 46, paddingHorizontal: space.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border },
  reasonOn: { borderColor: colors.goldLine, backgroundColor: colors.primarySoft },
  dot: { width: 16, height: 16, borderRadius: 8, borderWidth: 1.5, borderColor: colors.faint },
  dotOn: { borderColor: colors.gold, backgroundColor: colors.gold },
  reasonText: { fontFamily: fonts.sans, fontSize: 15, color: colors.ink, flex: 1 },
  error: { ...type.small, color: colors.danger, marginBottom: space.md },
});
