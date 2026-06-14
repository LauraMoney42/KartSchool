// App shell: menu → game → results. State-machine navigation keeps
// dependencies light (no router needed for three screens).
import React, { useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import GameScreen from './src/GameScreen';
import MenuScreen from './src/MenuScreen';
import ResultsScreen from './src/ResultsScreen';
import { GameResult, Mission } from './src/types';

type Screen =
  | { name: 'menu' }
  | { name: 'game'; mission: Mission; runId: number }
  | { name: 'results'; mission: Mission; result: GameResult };

export default function App() {
  const [screen, setScreen] = useState<Screen>({ name: 'menu' });
  const [bestScores, setBestScores] = useState<Record<string, GameResult>>({});
  const [hasLicense, setHasLicense] = useState(false);
  const [runId, setRunId] = useState(0);

  const startMission = (mission: Mission) => {
    const next = runId + 1;
    setRunId(next);
    setScreen({ name: 'game', mission, runId: next });
  };

  const endMission = (mission: Mission) => (result: GameResult) => {
    setBestScores((prev) => {
      const old = prev[mission.id];
      if (!old || result.score > old.score || (result.passed && !old.passed)) {
        return { ...prev, [mission.id]: result };
      }
      return prev;
    });
    if (mission.isTest && result.passed) setHasLicense(true);
    setScreen({ name: 'results', mission, result });
  };

  return (
    <>
      <StatusBar hidden />
      {screen.name === 'menu' ? (
        <MenuScreen onPick={startMission} bestScores={bestScores} hasLicense={hasLicense} />
      ) : screen.name === 'game' ? (
        // key forces a fresh GameScreen per run (clean refs/state on retry)
        <GameScreen key={screen.runId} mission={screen.mission} onEnd={endMission(screen.mission)} />
      ) : (
        <ResultsScreen
          mission={screen.mission}
          result={screen.result}
          onRetry={() => startMission(screen.mission)}
          onMenu={() => setScreen({ name: 'menu' })}
        />
      )}
    </>
  );
}
