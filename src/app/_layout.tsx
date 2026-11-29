import { Pressable, Text } from 'react-native';
import { Stack, router } from 'expo-router';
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
        <Stack.Screen
          name="index"
          options={{
            title: "Stephanie's Recipes",
            headerRight: () => (
              <Pressable hitSlop={10} onPress={() => router.push('/pantry')}>
                <Text style={{ color: colors.accent, fontSize: 16, fontWeight: '600' }}>Pantry</Text>
              </Pressable>
            ),
          }}
        />
        <Stack.Screen name="recipe/[id]" options={{ title: 'Recipe' }} />
        <Stack.Screen name="edit/[id]" options={{ title: 'Edit recipe' }} />
        <Stack.Screen name="scan" options={{ title: 'Scan a recipe' }} />
        <Stack.Screen name="plan" options={{ title: 'Next week' }} />
        <Stack.Screen name="plan-pick" options={{ title: 'Add a meal' }} />
        <Stack.Screen name="grocery" options={{ title: 'Grocery list' }} />
        <Stack.Screen name="pantry" options={{ title: 'Pantry' }} />
        <Stack.Screen name="cook" options={{ title: 'What can I make?' }} />
      </Stack>
    </>
  );
}
