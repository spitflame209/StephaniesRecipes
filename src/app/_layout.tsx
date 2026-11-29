import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { colors } from '../components/theme';

export default function RootLayout() {
  return (
    <>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.background },
          headerTintColor: colors.accent,
          headerTitleStyle: { color: colors.text },
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen name="index" options={{ title: "Stephanie's Recipes" }} />
        <Stack.Screen name="recipe/[id]" options={{ title: 'Recipe' }} />
        <Stack.Screen name="edit/[id]" options={{ title: 'Edit recipe' }} />
        <Stack.Screen name="plan" options={{ title: 'Next week' }} />
        <Stack.Screen name="plan-pick" options={{ title: 'Add a meal' }} />
        <Stack.Screen name="grocery" options={{ title: 'Grocery list' }} />
      </Stack>
    </>
  );
}
