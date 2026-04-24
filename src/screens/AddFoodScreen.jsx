import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Keyboard,
  Modal,
  RefreshControl,
  Animated,
  PanResponder,
  ToastAndroid,
} from 'react-native';
import { loadFoodLog, saveFoodLog } from '../storage/storage';

const today = () => new Date().toISOString().split('T')[0];

const DEBOUNCE_MS = 300;
const RESULTS_PER_PAGE = 4;

// ─── Category color map ───────────────────────────────────────
const CATEGORY_COLORS = {
  carb: '#f5a623',
  protein: '#e94560',
  fat: '#50fa7b',
  fiber: '#8be9fd',
};

const ACTION_WIDTH = 110;

const normalizeFoodName = name =>
  String(name).trim().replace(/\s+/g, '_').toLowerCase();

const formatFoodLabel = name =>
  String(name)
    .trim()
    .replace(/_/g, ' ')
    .replace(/\b\w/g, chr => chr.toUpperCase());

// ─── Swipeable Result Card ─────────────────────────────────────
function SwipeResultCard({ foodName, foodData, onAdd }) {
  const translateX = useRef(new Animated.Value(0)).current;
  const isOpen = useRef(false);
  const catColor = CATEGORY_COLORS[foodData.category] ?? '#888';

  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, gestureState) =>
        Math.abs(gestureState.dx) > 8 && Math.abs(gestureState.dy) < Math.abs(gestureState.dx),
      onPanResponderMove: (_, gestureState) => {
        const newX = isOpen.current ? gestureState.dx - ACTION_WIDTH : gestureState.dx;
        const clamped = Math.min(0, Math.max(-ACTION_WIDTH, newX));
        translateX.setValue(clamped);
      },
      onPanResponderRelease: (_, gestureState) => {
        const threshold = ACTION_WIDTH / 2;
        if (gestureState.dx < -threshold || (isOpen.current && gestureState.dx < threshold)) {
          Animated.spring(translateX, { toValue: -ACTION_WIDTH, useNativeDriver: true }).start(() => {
            isOpen.current = true;
          });
        } else {
          Animated.spring(translateX, { toValue: 0, useNativeDriver: true }).start(() => {
            isOpen.current = false;
          });
        }
      },
    }),
  ).current;

  const close = () => {
    Animated.spring(translateX, { toValue: 0, useNativeDriver: true }).start();
    isOpen.current = false;
  };

  const handleAdd = () => {
    onAdd(foodName, foodData);
    close();
  };

  return (
    <View style={styles.swipeContainer}>
      <View style={styles.swipeActions}>
        <TouchableOpacity style={styles.swipeAction} onPress={handleAdd}>
          <Text style={styles.swipeActionText}>ADD</Text>
        </TouchableOpacity>
      </View>
      <Animated.View
        style={[styles.resultCard, { transform: [{ translateX }] }]}
        {...panResponder.panHandlers}
      >
        <View style={styles.resultNameRow}>
          <Text style={styles.resultName}>{formatFoodLabel(foodName)}</Text>
          <View
            style={[
              styles.catTag,
              { backgroundColor: catColor + '22', borderColor: catColor },
            ]}
          >
            <Text style={[styles.catText, { color: catColor }]}>
              {foodData.category}
            </Text>
          </View>
        </View>

        {foodData.tags?.length > 0 && (
          <View style={styles.tagsRow}>
            {foodData.tags.map((tag, i) => (
              <View key={i} style={styles.tag}>
                <Text style={styles.tagText}>{tag.replace(/_/g, ' ')}</Text>
              </View>
            ))}
          </View>
        )}

        <View style={styles.macroRow}>
          <View style={styles.macroCell}>
            <Text style={styles.macroCellVal}>{foodData.calories}</Text>
            <Text style={styles.macroCellLabel}>calories</Text>
          </View>
          <View style={[styles.macroCell, styles.macroDivider]}>
            <Text style={[styles.macroCellVal, { color: '#e94560' }]}>
              {foodData.protein}
            </Text>
            <Text style={styles.macroCellLabel}>protein</Text>
          </View>
          <View style={[styles.macroCell, styles.macroDivider]}>
            <Text style={[styles.macroCellVal, { color: '#f5a623' }]}>
              {foodData.carbs}
            </Text>
            <Text style={styles.macroCellLabel}>carbs</Text>
          </View>
          <View style={[styles.macroCell, styles.macroDivider]}>
            <Text style={[styles.macroCellVal, { color: '#50fa7b' }]}>
              {foodData.fat}
            </Text>
            <Text style={styles.macroCellLabel}>fat</Text>
          </View>
          <View style={[styles.macroCell, styles.macroDivider]}>
            <Text style={[styles.macroCellVal, { color: '#8be9fd' }]}>
              {foodData.fiber}
            </Text>
            <Text style={styles.macroCellLabel}>fiber</Text>
          </View>
        </View>
      </Animated.View>
    </View>
  );
}

// ─── Selected Food Card ───────────────────────────────────────
function SelectedFoodCard({ foodName, foodData, onChange }) {
  const catColor = CATEGORY_COLORS[foodData.category] ?? '#888';
  return (
    <View style={styles.selectedCard}>
      {/* Header */}
      <View style={styles.selectedHeader}>
        <View style={styles.tick}>
          <Text style={styles.tickText}>✓</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.selectedName}>{foodName}</Text>
          <View
            style={[
              styles.catTag,
              { backgroundColor: catColor + '22', borderColor: catColor },
            ]}
          >
            <Text style={[styles.catText, { color: catColor }]}>
              {foodData.category}
            </Text>
          </View>
        </View>
        <TouchableOpacity style={styles.changeBtn} onPress={onChange}>
          <Text style={styles.changeBtnText}>Change</Text>
        </TouchableOpacity>
      </View>

      {/* Tags */}
      {foodData.tags?.length > 0 && (
        <View style={[styles.tagsRow, { marginBottom: 14 }]}>
          {foodData.tags.map((tag, i) => (
            <View key={i} style={styles.tag}>
              <Text style={styles.tagText}>{tag.replace(/_/g, ' ')}</Text>
            </View>
          ))}
        </View>
      )}

      {/* Macro grid — raw values as returned by API */}
      <Text style={styles.sectionTitle}>NUTRITION INFO</Text>
      <View style={styles.nutriGrid}>
        {[
          { label: 'Calories', value: foodData.calories, color: '#fff' },
          { label: 'Protein', value: foodData.protein, color: '#e94560' },
          { label: 'Carbs', value: foodData.carbs, color: '#f5a623' },
          { label: 'Fat', value: foodData.fat, color: '#50fa7b' },
          { label: 'Fiber', value: foodData.fiber, color: '#8be9fd' },
        ].map(m => (
          <View key={m.label} style={styles.nutriCell}>
            <Text style={[styles.nutriVal, { color: m.color }]}>{m.value}</Text>
            <Text style={styles.nutriLabel}>{m.label}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

// ─── Main Screen ──────────────────────────────────────────────
export default function AddFoodScreen({ navigation }) {
  // ALL useState must come before useRef — never split or reorder hooks
  const [query, setQuery] = useState('');
  const [results, setResults] = useState({});
  const [searching, setSearching] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [searchDone, setSearchDone] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [selectedName, setSelectedName] = useState(null);
  const [selectedData, setSelectedData] = useState(null);
  const [activeTab, setActiveTab] = useState('search');
  const [manualName, setManualName] = useState('');
  const [manualCal, setManualCal] = useState('');
  const [manualP, setManualP] = useState('');
  const [manualC, setManualC] = useState('');
  const [manualF, setManualF] = useState('');
  const [selectedFoods, setSelectedFoods] = useState([]);
  const [allFoods, setAllFoods] = useState({});
  const [resultPage, setResultPage] = useState(1);
  const [calculatedData, setCalculatedData] = useState(null);
  const [calculating, setCalculating] = useState(false);

  const manualMode = activeTab === 'manual';
  const selectedMode = activeTab === 'selected';

  // useRef hooks always after useState
  const searchTimeout = useRef(null);
  const countdownTimer = useRef(null);

  const clearCountdown = () => {
    if (countdownTimer.current) clearInterval(countdownTimer.current);
    setCountdown(0);
  };

  const resetSearch = () => {
    setSelectedName(null);
    setSelectedData(null);
    setResults(Object.keys(allFoods).length ? allFoods : {});
    setResultPage(1);
    setSearchDone(true);
    clearCountdown();
    if (searchTimeout.current) clearTimeout(searchTimeout.current);
  };

  const loadAllFoods = async () => {
    setSearching(true);
    try {
      const response = await fetch('https://studentflowapi.onrender.com/api/foods');
      if (!response.ok) throw new Error(`Server error: ${response.status}`);
      const data = await response.json();
      const filtered = Object.fromEntries(
        Object.entries(data).filter(([, v]) => v && typeof v === 'object'),
      );
      setAllFoods(filtered);
      setResults(filtered);
      setResultPage(1);
      setSearchDone(true);
    } catch (e) {
      Alert.alert('Load Error', `Could not fetch food list.
${e.message}`);
      setAllFoods({});
      setResults({});
      setSearchDone(true);
    } finally {
      setSearching(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadAllFoods();
    return () => {
      if (searchTimeout.current) clearTimeout(searchTimeout.current);
      if (countdownTimer.current) clearInterval(countdownTimer.current);
    };
  }, []);

  // ── Debounced search ──
  const handleQueryChange = text => {
    setQuery(text);
    setSelectedName(null);
    setSelectedData(null);
    if (searchTimeout.current) clearTimeout(searchTimeout.current);
    if (countdownTimer.current) clearInterval(countdownTimer.current);

    const queryValue = text.trim().toLowerCase();
    if (queryValue.length < 2) {
      setResults(Object.keys(allFoods).length ? allFoods : {});
      setResultPage(1);
      setSearchDone(true);
      setSearching(false);
      setCountdown(0);
      return;
    }

    const normalizedQuery = queryValue.replace(/\s+/g, '_');

    // Filter locally using the loaded food list.
    const filtered = Object.fromEntries(
      Object.entries(allFoods).filter(
        ([name, value]) =>
          normalizeFoodName(name).includes(normalizedQuery) ||
          (value?.tags?.some(tag => tag.toLowerCase().includes(queryValue))) ||
          (value?.category?.toLowerCase().includes(queryValue)),
      ),
    );

    setResults(filtered);
    setResultPage(1);
    setSearchDone(true);
    setSearching(false);
    setCountdown(0);
  };

  // ── Select food from results ──
  // const handleSelect = (name, data) => {
  //   Keyboard.dismiss();
  //   setSelectedName(name);
  //   setSelectedData(data);
  //   setResults({});
  //   setQuery(name);
  // };

  const handleSelect = (name, data) => {
    Keyboard.dismiss();

    // prevent duplicates
    if (selectedFoods.find(f => f.name === name)) return;

    setSelectedFoods(prev => [
      ...prev,
      {
        name,
        displayName: formatFoodLabel(name),
        data,
        quantity: 0,
      },
    ]);
    setCalculatedData(null);

    if (Platform.OS === 'android') {
      ToastAndroid.show('Added to selected foods', ToastAndroid.SHORT);
    } else {
      Alert.alert('Added', 'Added to selected foods');
    }

    // Keep the search list visible after selecting an item.
    setResults(Object.keys(allFoods).length ? allFoods : {});
    setResultPage(1);
    setQuery('');
  };

  const updateQuantity = (index, qty) => {
    const updated = [...selectedFoods];
    updated[index].quantity = Number(qty);
    setSelectedFoods(updated);
    setCalculatedData(null);
  };

  const removeFood = index => {
    const updated = selectedFoods.filter((_, i) => i !== index);
    setSelectedFoods(updated);
    setCalculatedData(null);
  };

  const handleCalculate = async () => {
    if (selectedFoods.length === 0) {
      Alert.alert('No Foods', 'Add at least one food');
      return;
    }

    setCalculating(true);
    const payload = {
      items: selectedFoods.map(f => ({
        name: f.name,
        quantity: f.quantity,
      })),
    };

    try {
      const res = await fetch(
        'https://studentflowapi.onrender.com/api/calculate',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        },
      );

      if (!res.ok) {
        throw new Error(`Server error ${res.status}`);
      }

      const data = await res.json();
      setCalculatedData(data);
      Alert.alert('Success', 'Macros calculated!');
    } catch (e) {
      Alert.alert('Error', `Failed to calculate macros. ${e.message}`);
    } finally {
      setCalculating(false);
    }
  };

  // ── Save entry ──
  const handleSave = async () => {
    // ✅ Manual mode (no change)
    if (manualMode) {
      if (!manualName.trim()) {
        Alert.alert('Missing Info', 'Please enter a food name.');
        return;
      }

      const entry = {
        type: 'manual',
        name: manualName.trim(),
        calories: parseFloat(manualCal) || 0,
        protein: parseFloat(manualP) || 0,
        carbs: parseFloat(manualC) || 0,
        fats: parseFloat(manualF) || 0,
        time: new Date().toISOString(),
      };

      const existing = await loadFoodLog(today());
      await saveFoodLog(today(), [...existing, entry]);
      navigation.navigate('FoodLog');
      return;
    }

    if (!calculatedData) {
      Alert.alert('Calculate First', 'Please calculate macros before saving.');
      return;
    }

    const total = calculatedData.total || {};
    const entry = {
      type: 'meal',
      items: selectedFoods.map(f => ({
        name: f.name,
        quantity: f.quantity,
      })),
      calories: total.calories || 0,
      protein: total.protein || 0,
      carbs: total.carbs || 0,
      fats: total.fat || total.fats || 0,
      fiber: total.fiber || 0,
      total,
      breakdown: calculatedData.breakdown,
      time: new Date().toISOString(),
    };

    const existing = (await loadFoodLog(today())) || [];
    await saveFoodLog(today(), [...existing, entry]);

    navigation.navigate('FoodLog');
  };

  const resultEntries = Object.entries(results);
  const totalPages = Math.max(1, Math.ceil(resultEntries.length / RESULTS_PER_PAGE));
  const visibleResults = resultEntries.slice(
    (resultPage - 1) * RESULTS_PER_PAGE,
    resultPage * RESULTS_PER_PAGE,
  );
  const hasResults = resultEntries.length > 0;
  const showEmpty = searchDone && !hasResults && !searching && !selectedData;

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.container}>
        <View style={styles.modeToggle}>
          <TouchableOpacity
            style={[styles.modeBtn, activeTab === 'search' && styles.modeBtnActive]}
            onPress={() => setActiveTab('search')}
          >
            <Text
              style={[
                styles.modeBtnText,
                activeTab === 'search' && styles.modeBtnTextActive,
              ]}
            >
              🔍 Search Food
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.modeBtn, activeTab === 'manual' && styles.modeBtnActive]}
            onPress={() => setActiveTab('manual')}
          >
            <Text
              style={[
                styles.modeBtnText,
                activeTab === 'manual' && styles.modeBtnTextActive,
              ]}
            >
              ✏️ Enter Manually
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.modeBtn, activeTab === 'selected' && styles.modeBtnActive]}
            onPress={() => setActiveTab('selected')}
          >
            <Text
              style={[
                styles.modeBtnText,
                activeTab === 'selected' && styles.modeBtnTextActive,
              ]}
            >
              🛒 Selected Foods
            </Text>
          </TouchableOpacity>
        </View>
        <ScrollView
          style={styles.scrollArea}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadAllFoods();
              }}
              tintColor="#e94560"
              colors={['#e94560']}
            />
          }
        >

        {/* ══════════════════ SEARCH MODE ══════════════════ */}
        {activeTab === 'search' && (
          <>
            <Text style={styles.sectionTitle}>SEARCH FOOD</Text>
            <View style={styles.searchBar}>
              <Text style={styles.searchIcon}>🔍</Text>
              <TextInput
                style={styles.searchInput}
                value={query}
                onChangeText={handleQueryChange}
                placeholder="e.g. banana, chicken, oats..."
                placeholderTextColor="#444"
                autoFocus={!selectedData}
              />
              {(searching || countdown > 0) && (
                <ActivityIndicator
                  size="small"
                  color="#e94560"
                  style={{ marginRight: 8 }}
                />
              )}
              {query.length > 0 && (
                <TouchableOpacity
                  onPress={() => {
                    setQuery('');
                    resetSearch();
                  }}
                >
                  <Text style={styles.clearBtn}>✕</Text>
                </TouchableOpacity>
              )}
            </View>

            {/* Status hint */}
            {countdown > 0 && !searching && (
              <Text style={styles.hintText}>
                ⏳ Searching in {countdown}s...
              </Text>
            )}
            {searching && (
              <Text style={styles.hintText}>
                🔎 Fetching from food database...
              </Text>
            )}

            {/* Results list */}
            {hasResults && !selectedData && (
              <View style={{ marginTop: 8 }}>
                <Text style={styles.sectionTitle}>RESULTS</Text>
                {visibleResults.map(([name, data]) => (
                  <SwipeResultCard
                    key={name}
                    foodName={name}
                    foodData={data}
                    onAdd={handleSelect}
                  />
                ))}

                {totalPages > 1 && (
                  <View style={styles.paginationRow}>
                    <TouchableOpacity
                      style={[
                        styles.paginationBtn,
                        resultPage === 1 && styles.paginationBtnDisabled,
                      ]}
                      onPress={() => setResultPage(prev => Math.max(1, prev - 1))}
                      disabled={resultPage === 1}
                    >
                      <Text style={styles.paginationText}>Previous</Text>
                    </TouchableOpacity>

                    <Text style={styles.paginationInfo}>
                      Page {resultPage} of {totalPages}
                    </Text>

                    <TouchableOpacity
                      style={[
                        styles.paginationBtn,
                        resultPage === totalPages && styles.paginationBtnDisabled,
                      ]}
                      onPress={() => setResultPage(prev => Math.min(totalPages, prev + 1))}
                      disabled={resultPage === totalPages}
                    >
                      <Text style={styles.paginationText}>Next</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            )}

            {/* Empty state */}
            {showEmpty && (
              <View style={styles.emptyWrap}>
                <Text style={styles.emptyEmoji}>🤷</Text>
                <Text style={styles.emptyTitle}>No results for "{query}"</Text>
                <Text style={styles.emptyHint}>
                  Try a different name or use manual entry
                </Text>
              </View>
            )}
          </>
        )}

        {/* ══════════════════ MANUAL MODE ══════════════════ */}
        {manualMode && (
          <View style={styles.manualWrap}>
            <Text style={styles.sectionTitle}>FOOD NAME</Text>
            <TextInput
              style={styles.manualNameInput}
              value={manualName}
              onChangeText={setManualName}
              placeholder="e.g. Homemade Dal"
              placeholderTextColor="#444"
              autoFocus
            />
            <Text style={[styles.sectionTitle, { marginTop: 20 }]}>
              CALORIES
            </Text>
            <View style={styles.calCard}>
              <TextInput
                style={styles.calInput}
                value={manualCal}
                onChangeText={setManualCal}
                keyboardType="numeric"
                placeholder="0"
                placeholderTextColor="#333"
              />
              <Text style={styles.calUnit}>kcal</Text>
            </View>
            <Text style={[styles.sectionTitle, { marginTop: 16 }]}>MACROS</Text>
            <View style={styles.macroInputRow}>
              {[
                {
                  label: 'Protein',
                  val: manualP,
                  set: setManualP,
                  color: '#e94560',
                },
                {
                  label: 'Carbs',
                  val: manualC,
                  set: setManualC,
                  color: '#f5a623',
                },
                {
                  label: 'Fats',
                  val: manualF,
                  set: setManualF,
                  color: '#50fa7b',
                },
              ].map(m => (
                <View
                  key={m.label}
                  style={[styles.macroField, { borderTopColor: m.color }]}
                >
                  <Text style={[styles.macroFieldLabel, { color: m.color }]}>
                    {m.label}
                  </Text>
                  <TextInput
                    style={styles.macroFieldInput}
                    value={m.val}
                    onChangeText={m.set}
                    keyboardType="numeric"
                    placeholder="0"
                    placeholderTextColor="#333"
                  />
                  <Text style={styles.macroFieldUnit}>g</Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {activeTab === 'selected' && (
          <View style={{ marginTop: 12 }}>
            <Text style={styles.sectionTitle}>SELECTED FOODS</Text>
            {selectedFoods.length === 0 ? (
              <View style={styles.emptyWrap}>
                <Text style={styles.emptyEmoji}>🧾</Text>
                <Text style={styles.emptyTitle}>No selected foods yet</Text>
                <Text style={styles.emptyHint}>
                  Pick items from Search Food first.
                </Text>
              </View>
            ) : (
              <View style={{ marginBottom: 12 }}>
                {selectedFoods.map((food, index) => (
                  <View key={index} style={styles.multiCard}>
                    <View style={{ flex: 1, marginRight: 12 }}>
                      <Text style={styles.selectedName}>
                        {food.displayName || formatFoodLabel(food.name)}
                      </Text>
                      <TouchableOpacity onPress={() => removeFood(index)}>
                        <Text style={styles.removeText}>Remove</Text>
                      </TouchableOpacity>
                    </View>

                    <TextInput
                      style={styles.qtyInput}
                      placeholder="grams/ml"
                      keyboardType="numeric"
                      value={String(food.quantity)}
                      onChangeText={val => updateQuantity(index, val)}
                    />
                  </View>
                ))}
              </View>
            )}

            <TouchableOpacity
              style={[
                styles.calculateBtn,
                { backgroundColor: calculating ? '#555' : '#16213e' },
              ]}
              onPress={handleCalculate}
              disabled={selectedFoods.length === 0 || calculating}
            >
              {calculating ? (
                <View style={styles.calculateLoader}>
                  <ActivityIndicator size="small" color="#fff" />
                  <Text style={[styles.saveBtnText, { marginLeft: 8 }]}>Calculating...</Text>
                </View>
              ) : (
                <Text style={styles.saveBtnText}>CALCULATE MACROS</Text>
              )}
            </TouchableOpacity>
          </View>
        )}

        {(manualMode || activeTab === 'selected') && (
          <TouchableOpacity
            style={[
              styles.saveBtn,
              activeTab === 'selected' && !calculatedData && styles.saveBtnDisabled,
            ]}
            onPress={handleSave}
            disabled={activeTab === 'selected' && !calculatedData}
            activeOpacity={0.85}
          >
            <Text style={styles.saveBtnText}>ADD TO LOG</Text>
          </TouchableOpacity>
        )}
      </ScrollView>
    </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f0f1a' },
  scrollArea: { flex: 1 },
  content: { padding: 16, paddingBottom: 50 },

  sectionTitle: {
    color: '#e94560',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 2,
    marginBottom: 10,
  },

  // Mode toggle
  modeToggle: {
    flexDirection: 'row',
    backgroundColor: '#1a1a2e',
    borderRadius: 12,
    padding: 4,
    marginBottom: 20,
  },
  modeBtn: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 9,
  },
  modeBtnActive: { backgroundColor: '#e94560' },
  modeBtnText: { color: '#888', fontWeight: '700', fontSize: 10 },
  modeBtnTextActive: { color: '#fff' },

  // Search bar
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1a1a2e',
    borderRadius: 12,
    paddingHorizontal: 14,
    borderWidth: 1.5,
    borderColor: '#e94560',
    marginBottom: 6,
  },
  searchIcon: { fontSize: 16, marginRight: 8 },
  searchInput: { flex: 1, color: '#fff', fontSize: 16, paddingVertical: 14 },
  clearBtn: { color: '#555', fontSize: 16, paddingHorizontal: 8 },
  hintText: {
    color: '#555',
    fontSize: 11,
    textAlign: 'right',
    marginBottom: 12,
  },

  // Result card
  swipeContainer: {
    marginBottom: 10,
    overflow: 'hidden',
  },
  swipeActions: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    width: ACTION_WIDTH,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#e94560',
    borderRadius: 14,
  },
  swipeAction: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  swipeActionText: {
    color: '#fff',
    fontWeight: '900',
    letterSpacing: 1,
  },
  resultCard: {
    backgroundColor: '#1a1a2e',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#1e1e3a',
  },
  resultNameRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  resultName: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '800',
    flex: 1,
    marginRight: 8,
  },
  catTag: {
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  catText: {
    fontSize: 11,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  tagsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 },
  tag: {
    backgroundColor: '#16213e',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  tagText: { color: '#888', fontSize: 11 },
  macroRow: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: '#16213e',
    paddingTop: 10,
  },
  macroCell: { flex: 1, alignItems: 'center' },
  macroDivider: { borderLeftWidth: 1, borderLeftColor: '#16213e' },
  macroCellVal: { color: '#fff', fontSize: 14, fontWeight: '800' },
  macroCellLabel: { color: '#555', fontSize: 10, marginTop: 2 },

  // Empty
  emptyWrap: { alignItems: 'center', paddingVertical: 40 },
  emptyEmoji: { fontSize: 40, marginBottom: 10 },
  emptyTitle: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 6,
  },
  emptyHint: { color: '#555', fontSize: 13, textAlign: 'center' },

  // Selected card
  selectedCard: {
    backgroundColor: '#1a1a2e',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1.5,
    borderColor: '#e94560',
  },
  selectedHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    marginBottom: 10,
  },
  tick: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#e94560',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tickText: { color: '#fff', fontWeight: '900', fontSize: 14 },
  selectedName: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '800',
    marginBottom: 6,
  },
  changeBtn: {
    backgroundColor: '#16213e',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  changeBtnText: { color: '#e94560', fontSize: 12, fontWeight: '700' },

  // Nutrition grid
  nutriGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  nutriCell: {
    backgroundColor: '#0f3460',
    borderRadius: 12,
    padding: 14,
    alignItems: 'center',
    width: '30%',
    flexGrow: 1,
  },
  nutriVal: { fontSize: 20, fontWeight: '900', color: '#fff' },
  nutriLabel: { color: '#888', fontSize: 11, marginTop: 4 },

  // Manual
  manualWrap: { marginBottom: 16 },
  manualNameInput: {
    backgroundColor: '#1a1a2e',
    borderRadius: 12,
    padding: 16,
    color: '#fff',
    fontSize: 17,
    fontWeight: '600',
  },
  calCard: {
    backgroundColor: '#1a1a2e',
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    borderWidth: 2,
    borderColor: '#e94560',
  },
  calInput: {
    flex: 1,
    color: '#fff',
    fontSize: 38,
    fontWeight: '900',
    paddingVertical: 12,
  },
  calUnit: { color: '#555', fontSize: 16 },
  macroInputRow: { flexDirection: 'row', gap: 10 },
  macroField: {
    flex: 1,
    backgroundColor: '#1a1a2e',
    borderRadius: 12,
    padding: 12,
    borderTopWidth: 3,
    alignItems: 'center',
  },
  macroFieldLabel: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
    marginBottom: 4,
  },
  macroFieldInput: {
    color: '#fff',
    fontSize: 24,
    fontWeight: '900',
    textAlign: 'center',
    width: '100%',
    padding: 0,
  },
  macroFieldUnit: { color: '#555', fontSize: 12 },

  // Save
  saveBtn: {
    backgroundColor: '#e94560',
    borderRadius: 14,
    paddingVertical: 18,
    alignItems: 'center',
    marginTop: 8,
  },
  saveBtnDisabled: { backgroundColor: '#333', opacity: 0.6 },
  saveBtnText: {
    color: '#fff',
    fontWeight: '900',
    fontSize: 16,
    letterSpacing: 2,
  },
  multiCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#111',
    padding: 12,
    borderRadius: 12,
    marginBottom: 10,
  },

  qtyInput: {
    backgroundColor: '#222',
    color: '#fff',
    width: 90,
    padding: 8,
    borderRadius: 8,
    textAlign: 'center',
  },

  calculateBtn: {
    marginTop: 20,
    padding: 15,
    backgroundColor: '#e94560',
    borderRadius: 12,
    alignItems: 'center',
  },
  calculateLoader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },

  paginationRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
    gap: 10,
  },
  paginationBtn: {
    flex: 1,
    paddingVertical: 10,
    backgroundColor: '#1a1a2e',
    borderRadius: 12,
    alignItems: 'center',
  },
  paginationBtnDisabled: {
    backgroundColor: '#333',
  },
  paginationText: {
    color: '#fff',
    fontWeight: '700',
  },
  paginationInfo: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
    flex: 1,
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: '#0f0f1a',
    borderRadius: 18,
    padding: 18,
    maxHeight: '80%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  modalTitle: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '900',
  },
  closeBtn: {
    color: '#e94560',
    fontSize: 14,
    fontWeight: '800',
  },
  modalBody: {
    marginBottom: 10,
  },
  removeText: {
    color: '#e94560',
    fontSize: 12,
    marginTop: 4,
  },

  resultText: {
    color: '#fff',
    fontSize: 16,
    marginBottom: 5,
  },
});
