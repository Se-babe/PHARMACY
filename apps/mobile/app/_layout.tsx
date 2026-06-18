import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

export default function RootLayout() {
  return (
    <>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerStyle: { backgroundColor: '#0d9488' }, headerTintColor: '#fff' }}>
        <Stack.Screen name="index" options={{ title: 'Pharmacy PMS' }} />
      </Stack>
    </>
  );
}
