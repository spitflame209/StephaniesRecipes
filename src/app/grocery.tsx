import { useCallback, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { listRecipes } from '../recipes/storage';
import { buildGroceryList, formatItem, rebuildKeepingChecks, sortForShopping, toggleChecked } from '../grocery/buildGroceryList';
import type { GroceryItem } from '../grocery/types';
import { loadPantry } from '../pantry/storage';
import { subtractPantry } from '../pantry/subtractPantry';
import { loadGroceryList, loadPlan, saveGroceryList } from '../plan/storage';
import { colors, shared } from '../components/theme';

export default function GroceryListScreen() {
  const [items, setItems] = useState<GroceryItem[] | null>(null);
  const [titles, setTitles] = useState<Map<string, string>>(new Map());

  // Rebuild from the current plan every time, keeping check marks already made.
  useFocusEffect(
    useCallback(() => {
      (async () => {
        const [plan, recipes, previous, pantry] = await Promise.all([loadPlan(), listRecipes(), loadGroceryList(), loadPantry()]);
        // Take off anything already in the pantry, or reduce it to the amount still needed.
        const next = rebuildKeepingChecks(previous, subtractPantry(buildGroceryList(plan, recipes), pantry));
        setTitles(new Map(recipes.map((r) => [r.id, r.title])));
        setItems(next);
        saveGroceryList(next);
      })();
    }, []),
  );

  const sorted = useMemo(() => (items ? sortForShopping(items) : []), [items]);
  const left = items?.filter((i) => !i.checked).length ?? 0;

  if (!items) return <View style={shared.screen} />;

  const update = (next: GroceryItem[]) => {
    setItems(next);
    saveGroceryList(next);
  };

  return (
    <View style={shared.screen}>
      <FlatList
        data={sorted}
        keyExtractor={(i) => i.id}
        contentContainerStyle={shared.content}
        ListHeaderComponent={
          items.length > 0 ? (
            <Text style={styles.summary}>
              {left === 0 ? 'All done!' : `${left} of ${items.length} left to buy`}
            </Text>
          ) : undefined
        }
        ListEmptyComponent={<Text style={styles.empty}>Plan some meals for the week and your list shows up here.</Text>}
        renderItem={({ item }) => (
          <Pressable style={styles.row} onPress={() => update(toggleChecked(items, item.id))}>
            <View style={[styles.box, item.checked && styles.boxOn]}>
              {item.checked && <Text style={styles.tick}>✓</Text>}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.name, item.checked && styles.done]}>{formatItem(item)}</Text>
              <Text style={styles.meta} numberOfLines={1}>
                {item.recipeIds.map((id) => titles.get(id) || 'Recipe').join(', ')}
              </Text>
              {item.note && !item.checked ? <Text style={styles.note}>{item.note}</Text> : null}
            </View>
          </Pressable>
        )}
      />
      {items.some((i) => i.checked) && (
        <View style={styles.bottom}>
          <Pressable onPress={() => update(items.map((i) => ({ ...i, checked: false })))}>
            <Text style={[shared.linkText, { textAlign: 'center' }]}>Uncheck everything</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  summary: { fontSize: 15, color: colors.muted, marginBottom: 10 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  box: {
    width: 26,
    height: 26,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxOn: { backgroundColor: colors.accent },
  tick: { color: colors.accentText, fontWeight: '700', fontSize: 16 },
  name: { fontSize: 17, color: colors.text },
  done: { color: colors.muted, textDecorationLine: 'line-through' },
  meta: { fontSize: 13, color: colors.muted, marginTop: 2 },
  note: { fontSize: 13, color: colors.danger, marginTop: 2 },
  empty: { textAlign: 'center', color: colors.muted, fontSize: 16, marginTop: 40 },
  bottom: { padding: 16, paddingBottom: 32, borderTopWidth: 1, borderTopColor: colors.border },
});
