import { useCallback, useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { deleteRecipe, getRecipe } from '../../recipes/storage';
import { formatIngredient } from '../../recipes/quantity';
import type { Recipe } from '../../recipes/types';
import { colors, shared } from '../../components/theme';

function confirm(message: string, onYes: () => void) {
  if (Platform.OS === 'web') {
    if (window.confirm(message)) onYes();
    return;
  }
  Alert.alert(message, undefined, [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Delete', style: 'destructive', onPress: onYes },
  ]);
}

export default function RecipeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [recipe, setRecipe] = useState<Recipe | null | undefined>(undefined);

  useFocusEffect(
    useCallback(() => {
      getRecipe(id).then((r) => setRecipe(r ?? null));
    }, [id]),
  );

  if (recipe === undefined) return <View style={shared.screen} />;
  if (recipe === null) {
    return (
      <View style={[shared.screen, shared.content]}>
        <Text style={styles.body}>This recipe could not be found.</Text>
      </View>
    );
  }

  const times = [
    recipe.servings ? `Serves ${recipe.servings}` : null,
    recipe.prepMinutes ? `Prep ${recipe.prepMinutes} min` : null,
    recipe.cookMinutes ? `Cook ${recipe.cookMinutes} min` : null,
  ].filter(Boolean);
  const steps = recipe.steps.filter((s) => s.trim() !== '');

  return (
    <ScrollView style={shared.screen} contentContainerStyle={shared.content}>
      <Stack.Screen
        options={{
          title: recipe.title || 'Recipe',
          headerRight: () => (
            <Pressable onPress={() => router.push(`/edit/${recipe.id}`)} hitSlop={10} style={{ paddingHorizontal: 8 }}>
              <Text style={shared.linkText}>Edit</Text>
            </Pressable>
          ),
        }}
      />
      <Text style={styles.title}>{recipe.title || 'Untitled recipe'}</Text>
      {times.length > 0 && <Text style={styles.meta}>{times.join(' · ')}</Text>}
      {recipe.source ? <Text style={styles.meta}>From {recipe.source}</Text> : null}

      <Text style={shared.heading}>Ingredients</Text>
      {recipe.ingredients.length === 0 && <Text style={styles.muted}>None listed.</Text>}
      {recipe.ingredients.map((ing) => (
        <View key={ing.id} style={styles.row}>
          <Text style={styles.bullet}>•</Text>
          <Text style={styles.body}>{formatIngredient(ing)}</Text>
        </View>
      ))}

      <Text style={shared.heading}>Steps</Text>
      {steps.length === 0 && <Text style={styles.muted}>None listed.</Text>}
      {steps.map((step, i) => (
        <View key={i} style={styles.row}>
          <Text style={styles.stepNumber}>{i + 1}.</Text>
          <Text style={styles.body}>{step}</Text>
        </View>
      ))}

      {recipe.notes.trim() !== '' && (
        <>
          <Text style={shared.heading}>Notes</Text>
          <Text style={styles.body}>{recipe.notes}</Text>
        </>
      )}

      <Pressable
        style={styles.delete}
        onPress={() =>
          confirm(`Delete "${recipe.title || 'this recipe'}"?`, async () => {
            await deleteRecipe(recipe.id);
            router.back();
          })
        }
      >
        <Text style={styles.deleteText}>Delete recipe</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 26, fontWeight: '700', color: colors.text },
  meta: { fontSize: 15, color: colors.muted, marginTop: 6 },
  row: { flexDirection: 'row', marginBottom: 8 },
  bullet: { width: 20, fontSize: 16, color: colors.accent },
  stepNumber: { width: 28, fontSize: 16, fontWeight: '700', color: colors.accent },
  body: { flex: 1, fontSize: 16, lineHeight: 23, color: colors.text },
  muted: { fontSize: 16, color: colors.muted },
  delete: { marginTop: 40, alignItems: 'center', padding: 12 },
  deleteText: { color: colors.danger, fontSize: 16, fontWeight: '600' },
});
