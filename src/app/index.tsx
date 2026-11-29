import { useCallback, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { listRecipes } from '../recipes/storage';
import type { Recipe } from '../recipes/types';
import { colors, shared } from '../components/theme';

export default function RecipeListScreen() {
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [query, setQuery] = useState('');

  // Reload whenever this screen comes back into view (after adding or editing).
  useFocusEffect(
    useCallback(() => {
      listRecipes().then(setRecipes);
    }, []),
  );

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return recipes;
    return recipes.filter(
      (r) =>
        r.title.toLowerCase().includes(q) ||
        r.ingredients.some((i) => i.name.toLowerCase().includes(q)),
    );
  }, [recipes, query]);

  return (
    <View style={shared.screen}>
      <View style={styles.top}>
        <TextInput
          style={shared.input}
          placeholder="Search recipes or ingredients"
          placeholderTextColor={colors.muted}
          value={query}
          onChangeText={setQuery}
        />
      </View>
      <FlatList
        data={visible}
        keyExtractor={(r) => r.id}
        contentContainerStyle={shared.content}
        ListEmptyComponent={
          <Text style={styles.empty}>
            {recipes.length === 0
              ? 'No recipes yet. Tap "Add recipe" to write your first one.'
              : 'No recipes match your search.'}
          </Text>
        }
        renderItem={({ item }) => (
          <Pressable
            style={({ pressed }) => [styles.card, pressed && { opacity: 0.7 }]}
            onPress={() => router.push(`/recipe/${item.id}`)}
          >
            <Text style={styles.title}>{item.title || 'Untitled recipe'}</Text>
            <Text style={styles.meta}>
              {item.ingredients.length} ingredient{item.ingredients.length === 1 ? '' : 's'}
              {item.servings ? ` · serves ${item.servings}` : ''}
            </Text>
          </Pressable>
        )}
      />
      <View style={styles.bottom}>
        <View style={styles.links}>
          <Pressable hitSlop={8} onPress={() => router.push('/plan')}>
            <Text style={shared.linkText}>Plan next week</Text>
          </Pressable>
          <Pressable hitSlop={8} onPress={() => router.push('/grocery')}>
            <Text style={shared.linkText}>Grocery list</Text>
          </Pressable>
        </View>
        <View style={styles.addRow}>
          <Pressable style={[shared.button, styles.flex]} onPress={() => router.push('/edit/new')}>
            <Text style={shared.buttonText}>Add recipe</Text>
          </Pressable>
          <Pressable style={[shared.button, styles.flex]} onPress={() => router.push('/scan')}>
            <Text style={shared.buttonText}>Scan a recipe</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { paddingHorizontal: 16, paddingTop: 12 },
  bottom: { padding: 16, paddingBottom: 32, borderTopWidth: 1, borderTopColor: colors.border },
  addRow: { flexDirection: 'row', gap: 10 },
  flex: { flex: 1 },
  links: { flexDirection: 'row', justifyContent: 'space-around', marginBottom: 12 },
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
  empty: { textAlign: 'center', color: colors.muted, fontSize: 16, marginTop: 40 },
});
