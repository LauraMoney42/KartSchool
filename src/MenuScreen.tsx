// Title screen + lesson picker.
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { MISSIONS } from './missions';
import { GameResult, Mission } from './types';

interface Props {
  onPick: (m: Mission) => void;
  bestScores: Record<string, GameResult>;
  hasLicense: boolean;
}

export default function MenuScreen({ onPick, bestScores, hasLicense }: Props) {
  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <Text style={styles.logoCar}>🚗💨</Text>
        <View>
          <Text style={styles.title}>KartSchool</Text>
          <Text style={styles.tagline}>Learn the road. Earn the license. Have a blast.</Text>
        </View>
        {hasLicense ? <Text style={styles.licenseBadge}>🪪 Licensed!</Text> : null}
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.cards}
      >
        {MISSIONS.map((m) => {
          const best = bestScores[m.id];
          return (
            <Pressable
              key={m.id}
              style={({ pressed }) => [
                styles.card,
                m.isTest && styles.testCard,
                pressed && { transform: [{ scale: 0.97 }] },
              ]}
              onPress={() => onPick(m)}
            >
              <Text style={styles.cardEmoji}>{m.emoji}</Text>
              <Text style={styles.cardTitle}>{m.title}</Text>
              <Text style={styles.cardSub} numberOfLines={3}>
                {m.subtitle}
              </Text>
              <View style={styles.cardFooter}>
                {best ? (
                  <Text style={styles.bestTxt}>
                    {best.passed ? '✅' : '·'} Best: {m.scored ? `${best.score}` : '—'}
                  </Text>
                ) : (
                  <Text style={styles.bestTxt}>New!</Text>
                )}
                <Text style={styles.goTxt}>DRIVE ▶</Text>
              </View>
            </Pressable>
          );
        })}
      </ScrollView>

      <Text style={styles.footer}>Made for future great drivers 🛣️</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#A8DC8C', paddingTop: 30 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 28,
    gap: 14,
    marginBottom: 14,
  },
  logoCar: { fontSize: 44 },
  title: { fontSize: 34, fontWeight: '900', color: '#23323E', letterSpacing: 0.5 },
  tagline: { fontSize: 14, fontWeight: '700', color: '#3D6B49' },
  licenseBadge: {
    marginLeft: 'auto',
    fontSize: 16,
    fontWeight: '900',
    color: '#23323E',
    backgroundColor: '#FFD75E',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 14,
    overflow: 'hidden',
  },
  cards: { paddingHorizontal: 24, gap: 16, alignItems: 'center' },
  card: {
    width: 220,
    height: 210,
    backgroundColor: 'white',
    borderRadius: 22,
    padding: 18,
    justifyContent: 'flex-start',
    shadowColor: '#1A3322',
    shadowOpacity: 0.18,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },
  testCard: { backgroundColor: '#FFF3D6', borderWidth: 3, borderColor: '#FFB703' },
  cardEmoji: { fontSize: 34 },
  cardTitle: { fontSize: 19, fontWeight: '900', color: '#23323E', marginTop: 6 },
  cardSub: { fontSize: 13, fontWeight: '600', color: '#5A6B77', marginTop: 4, flex: 1 },
  cardFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  bestTxt: { fontSize: 13, fontWeight: '800', color: '#7A8A96' },
  goTxt: { fontSize: 14, fontWeight: '900', color: '#2EA44F' },
  footer: { textAlign: 'center', color: '#3D6B49', fontWeight: '700', padding: 12 },
});
