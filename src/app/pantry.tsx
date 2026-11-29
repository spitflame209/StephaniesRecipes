import { useCallback, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { addToPantry, removeFromPantry, setPantryItem } from '../pantry/pantry';
import { loadPantry, savePantry } from '../pantry/storage';
import type { PantryItem } from '../pantry/types';
import { formatQuantity, parseQuantity } from '../recipes/quantity';
import { colors, shared } from '../components/theme';

export default function PantryScreen() {
  const [items, setItems] = useState<PantryItem[]>([]);
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [unit, setUnit] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      loadPantry().then(setItems);
    }, []),
  );

  const update = (next: PantryItem[]) => {
    setItems(next);
    savePantry(next);
  };

  const clearForm = () => {
    setName('');
    setAmount('');
    setUnit('');
    setEditingId(null);
  };

  const submit = () => {
    if (!name.trim()) return;
    const input = { name, quantity: amount.trim() ? parseQuantity(amount) : null, unit: unit.trim() || null };
    update(editingId ? setPantryItem(items, editingId, input) : addToPantry(items, input));
    clearForm();
  };

  const startEdit = (item: PantryItem) => {
    setEditingId(item.id);
    setName(item.name);
    setAmount(item.quantity === null ? '' : formatQuantity(item.quantity));
    setUnit(item.unit ?? '');
  };

  const sorted = [...items].sort((a, b) => a.name.localeCompare(b.name));

  return (
    <View style={shared.screen}>
      <View style={styles.form}>
        <TextInput
          style={shared.input}
          placeholder="What do you have? e.g. flour"
          placeholderTextColor={colors.muted}
          value={name}
          onChangeText={setName}
          autoCapitalize="none"
        />
        <View style={styles.row}>
          <TextInput
            style={[shared.input, styles.half]}
            placeholder="Amount (optional)"
            placeholderTextColor={colors.muted}
            value={amount}
            onChangeText={setAmount}
          />
          <TextInput
            style={[shared.input, styles.half]}
            placeholder="Unit, e.g. cup"
            placeholderTextColor={colors.muted}
            value={unit}
            onChangeText={setUnit}
            autoCapitalize="none"
          />
        </View>
        <View style={styles.row}>
          <Pressable style={[shared.button, styles.grow]} onPress={submit}>
            <Text style={shared.buttonText}>{editingId ? 'Save' : 'Add to pantry'}</Text>
          </Pressable>
          {editingId && (
            <Pressable style={styles.cancel} onPress={clearForm}>
              <Text style={shared.linkText}>Cancel</Text>
            </Pressable>
          )}
        </View>
      </View>

      <FlatList
        data={sorted}
        keyExtractor={(i) => i.id}
        contentContainerStyle={shared.content}
        ListEmptyComponent={
          <Text style={styles.empty}>
            Nothing in your pantry yet. Add what you have so it comes off your grocery list.
          </Text>
        }
        renderItem={({ item }) => (
          <Pressable style={({ pressed }) => [styles.card, pressed && { opacity: 0.7 }]} onPress={() => startEdit(item)}>
            <View style={styles.grow}>
              <Text style={styles.title}>{item.name}</Text>
              <Text style={styles.meta}>
                {item.quantity === null ? 'Have some' : `${formatQuantity(item.quantity)}${item.unit ? ` ${item.unit}` : ''}`}
              </Text>
            </View>
            <Pressable
              hitSlop={10}
              onPress={() => {
                update(removeFromPantry(items, item.id));
                if (editingId === item.id) clearForm();
              }}
            >
              <Text style={styles.remove}>Remove</Text>
            </Pressable>
          </Pressable>
        )}
      />

      <View style={styles.bottom}>
        <Pressable style={shared.button} onPress={() => router.push('/cook')}>
          <Text style={shared.buttonText}>What can I make?</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  form: { padding: 16, gap: 8, borderBottomWidth: 1, borderBottomColor: colors.border },
  row: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  half: { flex: 1, width: 0 },
  grow: { flex: 1 },
  cancel: { paddingHorizontal: 12, paddingVertical: 12 },
  bottom: { padding: 16, paddingBottom: 32, borderTopWidth: 1, borderTopColor: colors.border },
  card: {
    backgroundColor: colors.card,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
  },
  title: { fontSize: 17, fontWeight: '600', color: colors.text, textTransform: 'capitalize' },
  meta: { fontSize: 14, color: colors.muted, marginTop: 4 },
  remove: { color: colors.danger, fontSize: 15, fontWeight: '600' },
  empty: { textAlign: 'center', color: colors.muted, fontSize: 16, marginTop: 40 },
});
