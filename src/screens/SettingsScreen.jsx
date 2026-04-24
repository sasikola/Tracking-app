import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { loadDailyGoals, saveDailyGoals } from '../storage/storage';
import { DAILY_GOALS } from '../constants/macros';

export default function SettingsScreen() {
  const [calories, setCalories] = useState('');
  const [protein, setProtein] = useState('');
  const [carbs, setCarbs] = useState('');
  const [fats, setFats] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadGoals = async () => {
      const stored = await loadDailyGoals();
      const goals = stored || DAILY_GOALS;
      setCalories(String(goals.calories));
      setProtein(String(goals.protein));
      setCarbs(String(goals.carbs));
      setFats(String(goals.fats));
      setLoading(false);
    };
    loadGoals();
  }, []);

  const validateNumber = value => {
    const number = parseFloat(value);
    return Number.isFinite(number) && number >= 0;
  };

  const handleSave = async () => {
    if (
      !validateNumber(calories) ||
      !validateNumber(protein) ||
      !validateNumber(carbs) ||
      !validateNumber(fats)
    ) {
      Alert.alert('Invalid Values', 'Please enter valid numeric goals for all fields.');
      return;
    }

    const newGoals = {
      calories: Number(calories),
      protein: Number(protein),
      carbs: Number(carbs),
      fats: Number(fats),
    };

    await saveDailyGoals(newGoals);
    Alert.alert('Saved', 'Daily macro goals updated successfully.');
  };

  if (loading) {
    return (
      <View style={styles.loadingWrapper}>
        <Text style={styles.loadingText}>Loading settings…</Text>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        <Text style={styles.title}>Daily Macro Goals</Text>
        <Text style={styles.subtitle}>
          Update the daily calorie and macro targets shown on the dashboard.
        </Text>

        <View style={styles.fieldRow}>
          <Text style={styles.fieldLabel}>Calories</Text>
          <TextInput
            style={styles.fieldInput}
            value={calories}
            onChangeText={setCalories}
            keyboardType="numeric"
            placeholder="2000"
            placeholderTextColor="#555"
          />
        </View>

        <View style={styles.fieldRow}>
          <Text style={styles.fieldLabel}>Protein (g)</Text>
          <TextInput
            style={styles.fieldInput}
            value={protein}
            onChangeText={setProtein}
            keyboardType="numeric"
            placeholder="130"
            placeholderTextColor="#555"
          />
        </View>

        <View style={styles.fieldRow}>
          <Text style={styles.fieldLabel}>Carbs (g)</Text>
          <TextInput
            style={styles.fieldInput}
            value={carbs}
            onChangeText={setCarbs}
            keyboardType="numeric"
            placeholder="200"
            placeholderTextColor="#555"
          />
        </View>

        <View style={styles.fieldRow}>
          <Text style={styles.fieldLabel}>Fats (g)</Text>
          <TextInput
            style={styles.fieldInput}
            value={fats}
            onChangeText={setFats}
            keyboardType="numeric"
            placeholder="65"
            placeholderTextColor="#555"
          />
        </View>

        <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
          <Text style={styles.saveText}>Save Goals</Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f0f1a' },
  content: { padding: 16, paddingBottom: 30 },
  title: { color: '#e94560', fontSize: 20, fontWeight: '900', marginBottom: 10 },
  subtitle: { color: '#888', fontSize: 14, lineHeight: 20, marginBottom: 24 },
  fieldRow: { marginBottom: 18 },
  fieldLabel: { color: '#fff', fontSize: 13, marginBottom: 8, fontWeight: '700' },
  fieldInput: {
    backgroundColor: '#1a1a2e',
    borderRadius: 14,
    padding: 14,
    color: '#fff',
    fontSize: 16,
    borderWidth: 1,
    borderColor: '#333',
  },
  saveBtn: {
    backgroundColor: '#e94560',
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: 'center',
    marginTop: 10,
  },
  saveText: { color: '#fff', fontWeight: '900', letterSpacing: 1 },
  loadingWrapper: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#0f0f1a' },
  loadingText: { color: '#fff', fontSize: 16 },
});
