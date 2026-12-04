import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radius, space, type } from '../theme';
import { Button } from './ui';

/** An in-app confirm dialog (system dialogs are unavailable in some web views). */
export function ConfirmDialog({
  visible,
  title,
  message,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
}: {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <Pressable style={s.backdrop} onPress={onCancel} accessibilityLabel={cancelLabel}>
        <Pressable style={s.sheet} onPress={() => {}} accessibilityRole="alert">
          <Text style={[type.title, { fontSize: 22 }]}>{title}</Text>
          <Text style={[type.body, { color: colors.muted, marginVertical: space.lg }]}>{message}</Text>
          <View style={{ gap: space.sm }}>
            <Button title={confirmLabel} variant="danger" onPress={onConfirm} />
            <Button title={cancelLabel} variant="secondary" onPress={onCancel} />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const s = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(31,26,36,0.45)', justifyContent: 'center', padding: space.xl },
  sheet: { backgroundColor: colors.card, borderRadius: radius.lg, padding: space.xl, maxWidth: 420, width: '100%', alignSelf: 'center' },
});
