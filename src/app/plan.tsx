import { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { listRecipes } from '../recipes/storage';
import type { Recipe } from '../recipes/types';
import { dayLabel, mealsOn, removeMeal, setServings, weekDates, type MealPlan } from '../plan/mealPlan';
import { loadPlan, savePlan } from '../plan/storage';
import { colors, shared } from '../components/theme';

const SLOT_LABEL = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner', snack: 'Snack' } as const;

export default function WeeklyPlanScreen() {
  const [plan, setPlan] = useState<MealPlan | null>(null);
  const [recipes, setRecipes] = useState<Recipe[]>([]);

  useFocusEffect(
    useCallback(() => {
      loadPlan().then(setPlan);
      listRecipes().then(setRecipes);
    }, []),
  );

  const byId = useMemo(() => new Map(recipes.map((r) => [r.id, r])), [recipes]);

  if (!plan) return <View style={shared.screen} />;

  const update = (next: MealPlan) => {
    setPlan(next);
    savePlan(next);
  };

  return (
    <View style={shared.screen}>
      <ScrollView contentContainerStyle={shared.content}>
        {weekDates(plan).map((date) => {
          const meals = mealsOn(plan, date);
          return (
            <View key={date} style={styles.day}>
              <View style={styles.dayHeader}>
                <Text style={styles.dayTitle}>{dayLabel(date)}</Text>
                <Pressable hitSlop={10} onPress={() => router.push({ pathname: '/plan-pick', params: { date } })}>
                  <Text style={shared.linkText}>+ Add</Text>
                </Pressable>
              </View>
              {meals.length === 0 && <Text style={styles.none}>Nothing planned</Text>}
              {meals.map((m) => {
                const recipe = byId.get(m.recipeId);
                const serves = m.servings ?? recipe?.servings ?? null;
                return (
                  <View key={m.id} style={styles.meal}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.slot}>{SLOT_LABEL[m.slot]}</Text>
                      <Text style={styles.mealTitle}>{recipe?.title || 'Deleted recipe'}</Text>
                    </View>
                    {serves != null && (
                      <View style={styles.servings}>
                        <Pressable hitSlop={8} onPress={() => serves > 1 && update(setServings(plan, m.id, serves - 1))}>
                          <Text style={styles.step}>−</Text>
                        </Pressable>
                        <Text style={styles.serves}>{serves}</Text>
                        <Pressable hitSlop={8} onPress={() => update(setServings(plan, m.id, serves + 1))}>
                          <Text style={styles.step}>+</Text>
                        </Pressable>
                      </View>
                    )}
                    <Pressable hitSlop={10} onPress={() => update(removeMeal(plan, m.id))}>
                      <Text style={styles.remove}>✕</Text>
                    </Pressable>
                  </View>
                );
              })}
            </View>
          );
        })}
      </ScrollView>
      <View style={styles.bottom}>
        <Pressable
          style={[shared.button, plan.entries.length === 0 && { opacity: 0.5 }]}
          disabled={plan.entries.length === 0}
          onPress={() => router.push('/grocery')}
        >
          <Text style={shared.buttonText}>Make grocery list</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  day: { marginBottom: 18 },
  dayHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  dayTitle: { fontSize: 17, fontWeight: '700', color: colors.text },
  none: { color: colors.muted, fontSize: 15 },
  meal: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    padding: 12,
    marginBottom: 6,
  },
  slot: { fontSize: 13, color: colors.muted },
  mealTitle: { fontSize: 16, fontWeight: '600', color: colors.text },
  servings: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  step: { fontSize: 20, color: colors.accent, fontWeight: '700', paddingHorizontal: 4 },
  serves: { fontSize: 15, color: colors.text, minWidth: 18, textAlign: 'center' },
  remove: { fontSize: 16, color: colors.muted },
  bottom: { padding: 16, paddingBottom: 32, borderTopWidth: 1, borderTopColor: colors.border },
});
