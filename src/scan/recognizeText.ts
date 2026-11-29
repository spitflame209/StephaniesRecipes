/**
 * Read the text in a photo, on the phone itself.
 *
 * Uses expo-text-extractor: Apple Vision on iPhone, Google ML Kit on Android.
 * Free, works offline, and the photo never leaves the phone.
 *
 * It is a native module, so it is missing in Expo Go and on the web. We look
 * it up lazily so the rest of the app keeps working there, and the scan screen
 * falls back to "paste the text".
 */
import { requireOptionalNativeModule } from 'expo';

type TextExtractor = {
  isSupported: boolean;
  extractTextFromImage: (uri: string) => Promise<string[]>;
};

const native = requireOptionalNativeModule<TextExtractor>('ExpoTextExtractor');

export function canRecognizeText(): boolean {
  return !!native?.isSupported;
}

/** Lines of text in the image, top to bottom. */
export async function recognizeText(uri: string): Promise<string[]> {
  if (!native) throw new Error('Text recognition is not available in this build of the app.');
  // The module wants a plain file path on iOS (same as the library's own wrapper).
  const blocks = await native.extractTextFromImage(uri.replace('file://', ''));
  return blocks.flatMap((b) => b.split(/\r?\n/));
}
