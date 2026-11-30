import { useCallback, useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { listRecipes } from '../recipes/storage';
import { asBought, buildGroceryList, checkOff, formatItem, rebuildKeepingChecks, sortForShopping, toggleChecked } from '../grocery/buildGroceryList';
import type { GroceryItem } from '../grocery/types';
import { addGroceriesToPantry } from '../pantry/pantry';
import { loadPantry, savePantry } from '../pantry/storage';
import { subtractPantry } from '../pantry/subtractPantry';
import { loadGroceryList, loadPlan, saveGroceryList } from '../plan/storage';
import { formatQuantity, parseQuantity } from '../recipes/quantity';
import { colors, shared } from '../components/theme';

export default function GroceryListScreen() {
  const [items, setItems] = useState<GroceryItem[] | null>(null);
  const [titles, setTitles] = useState<Map<string, string>>(new Map());
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  // The item being checked off, while we ask how much was actually bought.
  const [asking, setAsking] = useState<GroceryItem | null>(null);
  const [amount, setAmount] = useState('');
  const [amountError, setAmountError] = useState<string | null>(null);

  // Rebuild from the current plan every time, keeping check marks already made.
  useFocusEffect(
    useCallback(() => {
      setMessage(null);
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

  const checkedCount = items.filter((i) => i.checked).length;

  const onTapItem = (item: GroceryItem) => {
    if (item.checked || item.quantity === null) {
      // Unchecking, or something like "salt to taste" with no amount to ask about.
      update(toggleChecked(items, item.id));
      return;
    }
    setAsking(item);
    setAmount(formatQuantity(item.quantity));
    setAmountError(null);
  };

  const confirmAmount = () => {
    if (!asking) return;
    const qty = parseQuantity(amount);
    if (qty === null || qty <= 0) {
      setAmountError('Enter an amount like 12, 1.5 or 1 1/2.');
      return;
    }
    update(checkOff(items, asking.id, qty));
    setAsking(null);
  };

  // After shopping: put everything checked into the pantry and take it off the list.
  const addCheckedToPantry = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const bought = items.filter((i) => i.checked);
      const pantry = await loadPantry();
      await savePantry(addGroceriesToPantry(pantry, bought.map(asBought).map(({ name, quantity, unit }) => ({ name, quantity, unit }))));
      update(items.filter((i) => !i.checked));
      setMessage(`Added ${bought.length} ${bought.length === 1 ? 'item' : 'items'} to your pantry.`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={shared.screen}>
      <FlatList
        data={sorted}
        keyExtractor={(i) => i.id}
        contentContainerStyle={shared.content}
        ListHeaderComponent={
          items.length > 0 || message ? (
            <>
              {message ? <Text style={styles.message}>{message}</Text> : null}
              {items.length > 0 ? (
                <Text style={styles.summary}>
                  {left === 0 ? 'All done!' : `${left} of ${items.length} left to buy`}
                </Text>
              ) : null}
            </>
          ) : undefined
        }
        ListEmptyComponent={<Text style={styles.empty}>Plan some meals for the week and your list shows up here.</Text>}
        renderItem={({ item }) => (
          <Pressable style={styles.row} onPress={() => onTapItem(item)}>
            <View style={[styles.box, item.checked && styles.boxOn]}>
              {item.checked && <Text style={styles.tick}>✓</Text>}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.name, item.checked && styles.done]}>{formatItem(asBought(item))}</Text>
              {item.checked && item.bought !== undefined && item.bought !== item.quantity ? (
                <Text style={styles.meta}>list said {formatItem(item)}</Text>
              ) : null}
              <Text style={styles.meta} numberOfLines={1}>
                {item.recipeIds.map((id) => titles.get(id) || 'Recipe').join(', ')}
              </Text>
              {item.note && !item.checked ? <Text style={styles.note}>{item.note}</Text> : null}
            </View>
          </Pressable>
        )}
      />
      {checkedCount > 0 && (
        <View style={styles.bottom}>
          <Pressable style={[shared.button, saving && { opacity: 0.6 }]} onPress={addCheckedToPantry} disabled={saving}>
            <Text style={shared.buttonText}>Add {checkedCount} checked to pantry</Text>
          </Pressable>
          <Pressable style={{ marginTop: 14 }} onPress={() => update(items.map(({ bought: _, ...i }) => ({ ...i, checked: false })))}>
            <Text style={[shared.linkText, { textAlign: 'center' }]}>Uncheck everything</Text>
          </Pressable>
        </View>
      )}
      <Modal visible={asking !== null} transparent animationType="fade" onRequestClose={() => setAsking(null)}>
        <View style={styles.backdrop}>
          <View style={styles.dialog}>
            <Text style={styles.dialogTitle}>How much {asking?.name} did you buy?</Text>
            {asking ? <Text style={styles.meta}>List says {formatItem(asking)}</Text> : null}
            <View style={styles.amountRow}>
              <TextInput
                style={[shared.input, { flex: 1 }]}
                value={amount}
                onChangeText={(t) => {
                  setAmount(t);
                  setAmountError(null);
                }}
                keyboardType="numbers-and-punctuation"
                autoFocus
                selectTextOnFocus
                returnKeyType="done"
                onSubmitEditing={confirmAmount}
              />
              {asking?.unit ? <Text style={styles.unit}>{asking.unit}</Text> : null}
            </View>
            {amountError ? <Text style={styles.note}>{amountError}</Text> : null}
            <View style={styles.dialogButtons}>
              <Pressable style={styles.cancel} onPress={() => setAsking(null)}>
                <Text style={shared.linkText}>Cancel</Text>
              </Pressable>
              <Pressable style={[shared.button, { flex: 1 }]} onPress={confirmAmount}>
                <Text style={shared.buttonText}>Check off</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  message: { fontSize: 15, color: colors.accent, fontWeight: '600', marginBottom: 6 },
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
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', padding: 24 },
  dialog: { backgroundColor: colors.card, borderRadius: 12, padding: 20 },
  dialogTitle: { fontSize: 18, fontWeight: '700', color: colors.text, marginBottom: 4 },
  amountRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14 },
  unit: { fontSize: 16, color: colors.text },
  dialogButtons: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 18 },
  cancel: { paddingVertical: 12, paddingHorizontal: 8 },
  bottom: { padding: 16, paddingBottom: 32, borderTopWidth: 1, borderTopColor: colors.border },
});
