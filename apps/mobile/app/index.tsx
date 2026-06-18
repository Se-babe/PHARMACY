import { View, Text, StyleSheet, ScrollView } from 'react-native';

const modules = [
  { name: 'Inventory', icon: '💊' },
  { name: 'Dispensing', icon: '🧾' },
  { name: 'Patients', icon: '👤' },
  { name: 'Procurement', icon: '📦' },
  { name: 'Finance', icon: '💰' },
  { name: 'Compliance', icon: '🛡️' },
  { name: 'Analytics', icon: '📊' },
  { name: 'Staff', icon: '👥' },
];

export default function HomeScreen() {
  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Pharmacy PMS Mobile</Text>
      <Text style={styles.subtitle}>Patient portal & field dispensing</Text>

      <View style={styles.stats}>
        <View style={styles.stat}><Text style={styles.statValue}>8</Text><Text style={styles.statLabel}>Modules</Text></View>
        <View style={styles.stat}><Text style={styles.statValue}>60+</Text><Text style={styles.statLabel}>Features</Text></View>
      </View>

      <Text style={styles.sectionTitle}>Quick Access</Text>
      {modules.map((m) => (
        <View key={m.name} style={styles.card}>
          <Text style={styles.cardIcon}>{m.icon}</Text>
          <Text style={styles.cardTitle}>{m.name}</Text>
        </View>
      ))}

      <Text style={styles.footer}>Connect to API: {process.env.EXPO_PUBLIC_API_URL || 'http://localhost:3001/api/v1'}</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  content: { padding: 20 },
  title: { fontSize: 24, fontWeight: '700', color: '#0f172a' },
  subtitle: { fontSize: 14, color: '#64748b', marginTop: 4, marginBottom: 20 },
  stats: { flexDirection: 'row', gap: 12, marginBottom: 24 },
  stat: { flex: 1, backgroundColor: '#0d9488', borderRadius: 12, padding: 16, alignItems: 'center' },
  statValue: { fontSize: 28, fontWeight: '700', color: '#fff' },
  statLabel: { fontSize: 12, color: '#ccfbf1', marginTop: 4 },
  sectionTitle: { fontSize: 16, fontWeight: '600', marginBottom: 12, color: '#0f172a' },
  card: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: 12, padding: 16, marginBottom: 8, borderWidth: 1, borderColor: '#e2e8f0' },
  cardIcon: { fontSize: 24, marginRight: 12 },
  cardTitle: { fontSize: 16, fontWeight: '500', color: '#0f172a' },
  footer: { fontSize: 11, color: '#94a3b8', textAlign: 'center', marginTop: 24 },
});
