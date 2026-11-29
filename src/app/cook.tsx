import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { listRecipes } from '../recipes/storage';
import { loadPantry } from '../pantry/storage';
import { suggestRecipes, type RecipeSuggestion } from '../pantry/suggestRecipes';
import { formatIngredient } from '../recipes/quantity';
import { colors, shared } from '../components/theme';

export default function WhatCanIMakeScreen() {
  const [suggestions, setSuggestions] = useState<RecipeSuggestion[] | null>(null);
  const [pantryEmpty, setPantryEmpty] = useState(false);

  useFocusEffect(
    useCallback(() => {
      Promise.all([listRecipes(), loadPantry()]).then(([recipes, pantry]) => {
        setPantryEmpty(pantry.length === 0);
        setSuggestions(suggestRecipes(recipes, pantry));
      });
    }, []),
  );

  if (!suggestions) return <View style={shared.screen} />;

  const ready = suggestions.filter((s) => s.canMake);
  const almost = suggestions.filter((s) => !s.canMake);

  return (
    <ScrollView style={shared.screen} contentContainerStyle={shared.content}>
      {pantryEmpty ? (
        <Text style={styles.empty}>Add what you have to your pantry first, then come back here.</Text>
      ) : suggestions.length === 0 ? (
        <Text style={styles.empty}>
          No recipes are within 2 ingredients of what you have. Add more to your pantry or try a grocery trip.
        </Text>
      ) : null}

      {ready.length > 0 && <Text style={shared.heading}>Ready to make</Text>}
      {ready.map((s) => (
        <Card key={s.recipe.id} s={s} />
      ))}

      {almost.length > 0 && <Text style={shared.heading}>Almost there</Text>}
      {almost.map((s) => (
        <Card key={s.recipe.id} s={s} />
      ))}
    </ScrollView>
  );
}

function Card({ s }: { s: RecipeSuggestion }) {
  return (
    <Pressable
      style={({ pressed }) => [styles.card, pressed && { opacity: 0.7 }]}
      onPress={() => router.push(`/recipe/${s.recipe.id}`)}
    >
      <Text style={styles.title}>{s.recipe.title || 'Untitled recipe'}</Text>
      {s.canMake ? (
        <Text style={styles.ok}>You have everything</Text>
      ) : (
        <Text style={styles.meta}>
          Missing: {s.missing.map((m) => formatIngredient(m)).join(', ')}
        </Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    marginBottom: 10,
  },
  title: { fontSize: 17, fontWeight: '600', color: colors.text },
  meta: { fontSize: 14, color: colors.muted, marginTop: 4 },
  ok: { fontSize: 14, color: '#2E7D32', marginTop: 4, fontWeight: '600' },
  empty: { textAlign: 'center', color: colors.muted, fontSize: 16, marginTop: 40 },
});
