// Post-drive report card — and the shiny license when the DMV test is passed.
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { GameResult, Mission, Violation } from './types';

interface Props {
  mission: Mission;
  result: GameResult;
  onRetry: () => void;
  onMenu: () => void;
}

function summarize(violations: Violation[]) {
  const byKind = new Map<string, { label: string; count: number; points: number }>();
  for (const v of violations) {
    const e = byKind.get(v.kind) ?? { label: v.label, count: 0, points: 0 };
    e.count += 1;
    e.points += v.points;
    byKind.set(v.kind, e);
  }
  return [...byKind.values()].sort((a, b) => b.points - a.points);
}

export default function ResultsScreen({ mission, result, onRetry, onMenu }: Props) {
  const rows = summarize(result.violations);
  const showLicense = mission.isTest && result.passed;
  const headline = !mission.scored
    ? 'Nice cruise! 🛼'
    : showLicense
      ? 'YOU PASSED! 🎉'
      : result.passed
        ? 'Lesson complete! ⭐'
        : result.completed
          ? 'So close — try again!'
          : 'Drive ended early';

  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.headline}>{headline}</Text>
        <Text style={styles.sub}>
          {mission.emoji} {mission.title}
          {mission.route.length
            ? ` · ${result.checkpointsHit}/${result.totalCheckpoints} stops`
            : ''}
        </Text>

        {showLicense ? (
          <View style={styles.license}>
            <View style={styles.licenseHeader}>
              <Text style={styles.licenseState}>🌴 SUNNYVILLE</Text>
              <Text style={styles.licenseType}>DRIVER LICENSE</Text>
            </View>
            <View style={styles.licenseBody}>
              <Text style={styles.licensePhoto}>🧑‍🎓</Text>
              <View style={{ flex: 1 }}>
                <Text style={styles.licenseName}>STAR DRIVER</Text>
                <Text style={styles.licenseRow}>CLASS: KART · SCORE: {result.score}/100</Text>
                <Text style={styles.licenseRow}>RESTRICTIONS: ALWAYS BE AWESOME</Text>
              </View>
              <Text style={styles.licenseStamp}>✅</Text>
            </View>
          </View>
        ) : null}

        {mission.scored ? (
          <View style={styles.scoreCard}>
            <Text style={styles.scoreBig}>{result.score}</Text>
            <Text style={styles.scoreOf}>/ 100{mission.isTest ? ' · need 80 to pass' : ''}</Text>
          </View>
        ) : null}

        {rows.length ? (
          <View style={styles.vioCard}>
            <Text style={styles.vioTitle}>Instructor notes</Text>
            {rows.map((r, i) => (
              <View key={i} style={styles.vioRow}>
                <Text style={styles.vioLabel}>
                  {r.label} ×{r.count}
                </Text>
                {mission.scored ? <Text style={styles.vioPts}>−{r.points}</Text> : null}
              </View>
            ))}
          </View>
        ) : (
          <Text style={styles.perfect}>Flawless driving — not a single note! 🌟</Text>
        )}

        <View style={styles.btnRow}>
          <Pressable style={styles.primaryBtn} onPress={onRetry}>
            <Text style={styles.primaryTxt}>🔁 Drive Again</Text>
          </Pressable>
          <Pressable style={styles.secondaryBtn} onPress={onMenu}>
            <Text style={styles.secondaryTxt}>🏠 Menu</Text>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#A8DC8C' },
  scroll: { alignItems: 'center', padding: 24, gap: 12 },
  headline: { fontSize: 30, fontWeight: '900', color: '#23323E', marginTop: 8 },
  sub: { fontSize: 15, fontWeight: '700', color: '#3D6B49' },
  license: {
    width: 380,
    maxWidth: '94%',
    backgroundColor: '#FDF6E3',
    borderRadius: 18,
    borderWidth: 3,
    borderColor: '#E2B53E',
    overflow: 'hidden',
    marginVertical: 6,
  },
  licenseHeader: {
    backgroundColor: '#2E86AB',
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  licenseState: { color: 'white', fontWeight: '900', fontSize: 14 },
  licenseType: { color: '#FFE08A', fontWeight: '900', fontSize: 14 },
  licenseBody: { flexDirection: 'row', alignItems: 'center', padding: 14, gap: 12 },
  licensePhoto: { fontSize: 44 },
  licenseName: { fontSize: 20, fontWeight: '900', color: '#23323E' },
  licenseRow: { fontSize: 12, fontWeight: '700', color: '#5A6B77', marginTop: 2 },
  licenseStamp: { fontSize: 30 },
  scoreCard: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  scoreBig: { fontSize: 52, fontWeight: '900', color: '#23323E' },
  scoreOf: { fontSize: 16, fontWeight: '800', color: '#5A6B77' },
  vioCard: {
    width: 420,
    maxWidth: '94%',
    backgroundColor: 'white',
    borderRadius: 18,
    padding: 16,
    gap: 6,
  },
  vioTitle: { fontSize: 15, fontWeight: '900', color: '#23323E', marginBottom: 4 },
  vioRow: { flexDirection: 'row', justifyContent: 'space-between' },
  vioLabel: { fontSize: 14, fontWeight: '700', color: '#3D4F5C' },
  vioPts: { fontSize: 14, fontWeight: '900', color: '#D64040' },
  perfect: { fontSize: 16, fontWeight: '800', color: '#2E7D43' },
  btnRow: { flexDirection: 'row', gap: 12, marginTop: 8 },
  primaryBtn: {
    backgroundColor: '#2EA44F',
    borderRadius: 16,
    paddingVertical: 13,
    paddingHorizontal: 26,
  },
  primaryTxt: { color: 'white', fontSize: 17, fontWeight: '900' },
  secondaryBtn: {
    backgroundColor: 'white',
    borderRadius: 16,
    paddingVertical: 13,
    paddingHorizontal: 26,
  },
  secondaryTxt: { color: '#3D4F5C', fontSize: 17, fontWeight: '900' },
});
