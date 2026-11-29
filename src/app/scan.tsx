import { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { canRecognizeText, recognizeText } from '../scan/recognizeText';
import { parseRecipeText } from '../scan/parseRecipeText';
import { setPendingScan } from '../scan/pendingScan';
import { colors, shared } from '../components/theme';

/**
 * Step 1 of adding a recipe from a picture: take a photo or pick screenshots,
 * read their text, let the person tidy the text, then hand it to the edit
 * screen to review as a recipe.
 */
export default function ScanScreen() {
  const [photos, setPhotos] = useState<string[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const ocr = canRecognizeText();

  const readImages = async (uris: string[]) => {
    setBusy(true);
    setMessage('');
    const found: string[] = [];
    for (const uri of uris) {
      try {
        const lines = await recognizeText(uri);
        if (lines.length) found.push(lines.join('\n'));
      } catch {
        setMessage('Could not read one of the pictures. Try a sharper photo or another screenshot.');
      }
    }
    setPhotos((p) => [...p, ...uris]);
    if (found.length) setText((t) => [t.trim(), ...found].filter(Boolean).join('\n'));
    else if (uris.length) setMessage('No text found in that picture. Try again with the recipe filling the frame.');
    setBusy(false);
  };

  const takePhoto = async () => {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      setMessage('The camera is turned off for this app. You can allow it in your phone settings.');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1 });
    if (!result.canceled) await readImages(result.assets.map((a) => a.uri));
  };

  const pickImages = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      orderedSelection: true,
      selectionLimit: 6,
      quality: 1,
    });
    if (!result.canceled) await readImages(result.assets.map((a) => a.uri));
  };

  const onContinue = () => {
    if (text.trim() === '') {
      setMessage('There is no text yet. Add a picture or paste the recipe.');
      return;
    }
    setPendingScan({ recipe: parseRecipeText(text), text });
    router.push('/edit/new?from=scan');
  };

  const startOver = () => {
    setPhotos([]);
    setText('');
    setMessage('');
  };

  return (
    <KeyboardAvoidingView
      style={shared.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={shared.content} keyboardShouldPersistTaps="handled">
        {ocr ? (
          <>
            <Text style={styles.intro}>
              Take a photo of a cookbook page or recipe card, or pick screenshots. A long recipe
              can be several screenshots; pick them in order.
            </Text>
            <View style={styles.buttons}>
              <Pressable style={[shared.button, styles.flex]} onPress={takePhoto} disabled={busy}>
                <Text style={shared.buttonText}>Take a photo</Text>
              </Pressable>
              <Pressable style={[shared.button, styles.flex]} onPress={pickImages} disabled={busy}>
                <Text style={shared.buttonText}>Pick screenshots</Text>
              </Pressable>
            </View>
          </>
        ) : (
          <Text style={styles.intro}>
            Reading text from pictures needs the installed app (it does not work in Expo Go or a
            web browser). For now, copy the recipe text and paste it below. On iPhone you can
            press and hold text in a photo to copy it.
          </Text>
        )}

        {photos.length > 0 && (
          <ScrollView horizontal style={styles.thumbs} contentContainerStyle={styles.thumbRow}>
            {photos.map((uri, i) => (
              <Image key={`${uri}-${i}`} source={{ uri }} style={styles.thumb} />
            ))}
          </ScrollView>
        )}

        {busy && (
          <View style={styles.busy}>
            <ActivityIndicator color={colors.accent} />
            <Text style={styles.busyText}>Reading the text…</Text>
          </View>
        )}
        {message !== '' && <Text style={styles.message}>{message}</Text>}

        <Text style={shared.heading}>Recipe text</Text>
        <Text style={styles.hint}>
          {ocr
            ? 'Fix anything that was read wrong, or paste text here. Keeping "Ingredients" and "Directions" on their own lines helps.'
            : 'Paste the whole recipe. Keeping "Ingredients" and "Directions" on their own lines helps.'}
        </Text>
        <TextInput
          style={[shared.input, styles.text]}
          value={text}
          onChangeText={setText}
          placeholder={'Grandma\'s Chili\nServes 6\nIngredients\n1 lb ground beef\n…\nDirections\n1. Brown the beef…'}
          placeholderTextColor={colors.muted}
          multiline
          autoCorrect={false}
        />

        <Pressable style={[shared.button, styles.gap]} onPress={onContinue} disabled={busy}>
          <Text style={shared.buttonText}>Turn into a recipe</Text>
        </Pressable>
        {(text !== '' || photos.length > 0) && (
          <Pressable style={styles.link} onPress={startOver}>
            <Text style={shared.linkText}>Start over</Text>
          </Pressable>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  gap: { marginTop: 16 },
  intro: { fontSize: 16, color: colors.text, lineHeight: 22 },
  buttons: { flexDirection: 'row', gap: 10, marginTop: 16 },
  thumbs: { marginTop: 16 },
  thumbRow: { gap: 8 },
  thumb: { width: 72, height: 96, borderRadius: 6, backgroundColor: colors.border },
  busy: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 16 },
  busyText: { color: colors.muted, fontSize: 15 },
  message: { color: colors.danger, fontSize: 15, marginTop: 12 },
  hint: { color: colors.muted, fontSize: 14, marginBottom: 8 },
  text: { minHeight: 220, textAlignVertical: 'top', fontSize: 15 },
  link: { paddingVertical: 12, alignItems: 'center' },
});
