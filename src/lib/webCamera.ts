import { Platform } from 'react-native';

/**
 * On the web, whether this page may use a live camera at all. A page shown inside a frame that
 * isn't allowed the camera (like the Claude preview) is blocked by the browser outright: asking
 * for permission can't help there. Always true in the apps.
 */
export function pageCanUseLiveCamera(): boolean {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return true;
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) return false;
  const doc = document as Document & {
    permissionsPolicy?: { allowsFeature(f: string): boolean };
    featurePolicy?: { allowsFeature(f: string): boolean };
  };
  const policy = doc.permissionsPolicy ?? doc.featurePolicy;
  return policy ? policy.allowsFeature('camera') : true;
}
