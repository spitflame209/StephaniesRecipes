import { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { getRecipe, saveRecipe } from '../../recipes/storage';
import { formatQuantity, parseQuantity } from '../../recipes/quantity';
import { emptyRecipe, newId, type Recipe } from '../../recipes/types';
import { clearPendingScan, peekPendingScan } from '../../scan/pendingScan';
import { colors, shared } from '../../components/theme';

/** While editing, amounts stay as typed text ("1 1/2") and are parsed on save. */
type IngredientDraft = { id: string; quantity: string; unit: string; name: string; note: string };

type Draft = {
  title: string;
  servings: string;
  prepMinutes: string;
  cookMinutes: string;
  source: string;
  ingredients: IngredientDraft[];
  steps: string[];
  notes: string;
};

const blankIngredient = (): IngredientDraft => ({
  id: newId(),
  quantity: '',
  unit: '',
  name: '',
  note: '',
});

function toDraft(r: Recipe): Draft {
  const num = (n: number | null) => (n === null ? '' : String(n));
  return {
    title: r.title,
    servings: num(r.servings),
    prepMinutes: num(r.prepMinutes),
    cookMinutes: num(r.cookMinutes),
    source: r.source ?? '',
    ingredients: r.ingredients.length
      ? r.ingredients.map((i) => ({
          id: i.id,
          quantity: formatQuantity(i.quantity),
          unit: i.unit ?? '',
          name: i.name,
          note: i.note ?? '',
        }))
      : [blankIngredient()],
    steps: r.steps.length ? r.steps : [''],
    notes: r.notes,
  };
}

function fromDraft(base: Recipe, d: Draft): Recipe {
  const whole = (s: string) => {
    const n = parseInt(s, 10);
    return Number.isFinite(n) && n > 0 ? n : null;
  };
  return {
    ...base,
    title: d.title.trim(),
    servings: whole(d.servings),
    prepMinutes: whole(d.prepMinutes),
    cookMinutes: whole(d.cookMinutes),
    source: d.source.trim() || undefined,
    ingredients: d.ingredients
      .filter((i) => i.name.trim() !== '')
      .map((i) => ({
        id: i.id,
        quantity: parseQuantity(i.quantity),
        unit: i.unit.trim() || null,
        name: i.name.trim(),
        ...(i.note.trim() ? { note: i.note.trim() } : {}),
      })),
    steps: d.steps.map((s) => s.trim()).filter((s) => s !== ''),
    notes: d.notes.trim(),
  };
}

export default function EditRecipeScreen() {
  const { id, from } = useLocalSearchParams<{ id: string; from?: string }>();
  const isNew = id === 'new';
  const scan = isNew && from === 'scan' ? peekPendingScan() : null;
  const [showScanText, setShowScanText] = useState(false);
  const [base, setBase] = useState<Recipe | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    (async () => {
      const r = isNew ? emptyRecipe() : ((await getRecipe(id)) ?? emptyRecipe());
      // Coming from the scan screen: start from what was read off the picture.
      if (scan) {
        Object.assign(r, scan.recipe);
        if (r.ingredients.length === 0) r.ingredients = emptyRecipe().ingredients;
        if (r.steps.length === 0) r.steps = [''];
      }
      setBase(r);
      setDraft(toDraft(r));
    })();
  }, [id, isNew]);

  if (!draft || !base) return <View style={shared.screen} />;

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) =>
    setDraft({ ...draft, [key]: value });

  const setIngredient = (index: number, field: keyof IngredientDraft, value: string) =>
    set(
      'ingredients',
      draft.ingredients.map((ing, i) => (i === index ? { ...ing, [field]: value } : ing)),
    );

  const badAmounts = draft.ingredients.filter(
    (i) => i.quantity.trim() !== '' && parseQuantity(i.quantity) === null,
  );

  const onSave = async () => {
    if (draft.title.trim() === '') {
      setError('Give the recipe a name.');
      return;
    }
    if (badAmounts.length) {
      setError('Some amounts could not be read. Use numbers like 2, 1.5, 3/4 or 1 1/2.');
      return;
    }
    const saved = await saveRecipe(fromDraft(base, draft));
    if (scan) {
      // Leave the scan screen out of the back stack.
      clearPendingScan();
      router.dismissTo('/');
      router.push(`/recipe/${saved.id}`);
    } else if (isNew) router.replace(`/recipe/${saved.id}`);
    else router.back();
  };

  return (
    <KeyboardAvoidingView
      style={shared.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Stack.Screen
        options={{
          title: isNew ? 'New recipe' : 'Edit recipe',
          headerRight: () => (
            <Pressable onPress={onSave} hitSlop={10} style={{ paddingHorizontal: 8 }}>
              <Text style={shared.linkText}>Save</Text>
            </Pressable>
          ),
        }}
      />
      <ScrollView contentContainerStyle={shared.content} keyboardShouldPersistTaps="handled">
        {scan && (
          <View style={styles.scanBanner}>
            <Text style={styles.scanTitle}>Check this before saving</Text>
            <Text style={styles.scanBody}>
              This was read from a picture, so some words or amounts may be off. Compare it with
              the original and fix anything that looks wrong.
            </Text>
            <Pressable onPress={() => setShowScanText(!showScanText)} hitSlop={8}>
              <Text style={[shared.linkText, styles.scanToggle]}>
                {showScanText ? 'Hide the text that was read' : 'Show the text that was read'}
              </Text>
            </Pressable>
            {showScanText && (
              <Text style={styles.scanText} selectable>
                {scan.text}
              </Text>
            )}
          </View>
        )}
        <Text style={shared.label}>Name</Text>
        <TextInput
          style={shared.input}
          value={draft.title}
          onChangeText={(t) => set('title', t)}
          placeholder="e.g. Grandma's chili"
          placeholderTextColor={colors.muted}
        />

        <View style={styles.numbers}>
          <NumberField label="Serves" value={draft.servings} onChange={(t) => set('servings', t)} />
          <NumberField
            label="Prep (min)"
            value={draft.prepMinutes}
            onChange={(t) => set('prepMinutes', t)}
          />
          <NumberField
            label="Cook (min)"
            value={draft.cookMinutes}
            onChange={(t) => set('cookMinutes', t)}
          />
        </View>

        <Text style={[shared.label, styles.gap]}>Source (optional)</Text>
        <TextInput
          style={shared.input}
          value={draft.source}
          onChangeText={(t) => set('source', t)}
          placeholder="Website, cookbook, or person"
          placeholderTextColor={colors.muted}
        />

        <Text style={shared.heading}>Ingredients</Text>
        <View style={styles.ingHeader}>
          <Text style={[shared.label, styles.qty]}>Amount</Text>
          <Text style={[shared.label, styles.unit]}>Unit</Text>
          <Text style={[shared.label, styles.flex]}>Ingredient</Text>
        </View>
        {draft.ingredients.map((ing, index) => {
          const bad = ing.quantity.trim() !== '' && parseQuantity(ing.quantity) === null;
          return (
            <View key={ing.id} style={styles.ingBlock}>
              <View style={styles.ingRow}>
                <TextInput
                  style={[shared.input, styles.qty, bad && styles.bad]}
                  value={ing.quantity}
                  onChangeText={(t) => setIngredient(index, 'quantity', t)}
                  placeholder="1 1/2"
                  placeholderTextColor={colors.muted}
                  keyboardType={Platform.OS === 'ios' ? 'numbers-and-punctuation' : 'default'}
                />
                <TextInput
                  style={[shared.input, styles.unit]}
                  value={ing.unit}
                  onChangeText={(t) => setIngredient(index, 'unit', t)}
                  placeholder="cup"
                  placeholderTextColor={colors.muted}
                  autoCapitalize="none"
                />
                <TextInput
                  style={[shared.input, styles.flex]}
                  value={ing.name}
                  onChangeText={(t) => setIngredient(index, 'name', t)}
                  placeholder="flour"
                  placeholderTextColor={colors.muted}
                />
                <Pressable
                  onPress={() =>
                    set(
                      'ingredients',
                      draft.ingredients.length === 1
                        ? [blankIngredient()]
                        : draft.ingredients.filter((_, i) => i !== index),
                    )
                  }
                  hitSlop={8}
                  style={styles.remove}
                  accessibilityLabel="Remove ingredient"
                >
                  <Text style={styles.removeText}>✕</Text>
                </Pressable>
              </View>
              <TextInput
                style={[shared.input, styles.note]}
                value={ing.note}
                onChangeText={(t) => setIngredient(index, 'note', t)}
                placeholder="Note (optional), e.g. finely chopped"
                placeholderTextColor={colors.muted}
              />
            </View>
          );
        })}
        <Pressable
          onPress={() => set('ingredients', [...draft.ingredients, blankIngredient()])}
          style={styles.add}
        >
          <Text style={shared.linkText}>+ Add ingredient</Text>
        </Pressable>

        <Text style={shared.heading}>Steps</Text>
        {draft.steps.map((step, index) => (
          <View key={index} style={styles.ingRow}>
            <Text style={styles.stepNumber}>{index + 1}.</Text>
            <TextInput
              style={[shared.input, styles.flex, styles.multiline]}
              value={step}
              onChangeText={(t) =>
                set(
                  'steps',
                  draft.steps.map((s, i) => (i === index ? t : s)),
                )
              }
              placeholder="Describe this step"
              placeholderTextColor={colors.muted}
              multiline
            />
            <Pressable
              onPress={() =>
                set(
                  'steps',
                  draft.steps.length === 1 ? [''] : draft.steps.filter((_, i) => i !== index),
                )
              }
              hitSlop={8}
              style={styles.remove}
              accessibilityLabel="Remove step"
            >
              <Text style={styles.removeText}>✕</Text>
            </Pressable>
          </View>
        ))}
        <Pressable onPress={() => set('steps', [...draft.steps, ''])} style={styles.add}>
          <Text style={shared.linkText}>+ Add step</Text>
        </Pressable>

        <Text style={shared.heading}>Notes</Text>
        <TextInput
          style={[shared.input, styles.multiline]}
          value={draft.notes}
          onChangeText={(t) => set('notes', t)}
          placeholder="Tips, swaps, who liked it"
          placeholderTextColor={colors.muted}
          multiline
        />

        {error !== '' && <Text style={styles.error}>{error}</Text>}
        <Pressable style={[shared.button, styles.gap]} onPress={onSave}>
          <Text style={shared.buttonText}>Save recipe</Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function NumberField(props: { label: string; value: string; onChange: (t: string) => void }) {
  return (
    <View style={styles.flex}>
      <Text style={shared.label}>{props.label}</Text>
      <TextInput
        style={shared.input}
        value={props.value}
        onChangeText={(t) => props.onChange(t.replace(/[^0-9]/g, ''))}
        keyboardType="number-pad"
        placeholder="—"
        placeholderTextColor={colors.muted}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  gap: { marginTop: 16 },
  numbers: { flexDirection: 'row', gap: 10, marginTop: 16 },
  ingHeader: { flexDirection: 'row', gap: 6, paddingRight: 30 },
  ingBlock: { marginBottom: 12 },
  ingRow: { flexDirection: 'row', gap: 6, alignItems: 'flex-start', marginBottom: 6 },
  qty: { width: 72 },
  unit: { width: 72 },
  note: { fontSize: 14, paddingVertical: 6 },
  bad: { borderColor: colors.danger },
  remove: { width: 24, paddingTop: 10, alignItems: 'center' },
  removeText: { fontSize: 16, color: colors.muted },
  add: { paddingVertical: 8 },
  stepNumber: { width: 24, paddingTop: 10, fontSize: 16, fontWeight: '700', color: colors.accent },
  multiline: { minHeight: 64, textAlignVertical: 'top' },
  error: { color: colors.danger, fontSize: 15, marginTop: 16 },
  scanBanner: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.accent,
    borderRadius: 10,
    padding: 12,
    marginBottom: 16,
  },
  scanTitle: { fontSize: 16, fontWeight: '700', color: colors.text },
  scanBody: { fontSize: 14, color: colors.muted, marginTop: 4, lineHeight: 20 },
  scanToggle: { fontSize: 15, marginTop: 8 },
  scanText: { fontSize: 13, color: colors.text, marginTop: 8, lineHeight: 18 },
});
