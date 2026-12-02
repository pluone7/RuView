import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { Button, PermissionsAndroid, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import WifiManager from 'react-native-wifi-reborn';
import PoseView from './PoseView';
import { presenceScore, ScanSample } from './presence';

const SCAN_INTERVAL_MS = 6000; // Android limits WiFi scans; keep the interval slow.

export default function App() {
  const [running, setRunning] = useState(false);
  const [score, setScore] = useState<number | null>(null);
  const [status, setStatus] = useState('Idle');
  const samples = useRef<ScanSample[]>([]);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const requestPermission = async () => {
    if (Platform.OS !== 'android') return false;
    const result = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION);
    return result === PermissionsAndroid.RESULTS.GRANTED;
  };

  const scanOnce = async () => {
    try {
      const list = await WifiManager.reScanAndLoadWifiList();
      if (!list.length) return;
      const strongest = list.reduce((a, b) => (b.level > a.level ? b : a));
      samples.current.push({ bssid: strongest.BSSID, level: strongest.level, timestamp: Date.now() });
      samples.current = samples.current.slice(-30);
      setScore(presenceScore(samples.current));
      setStatus(`Tracking ${strongest.SSID || strongest.BSSID} (${strongest.level} dBm)`);
    } catch {
      setStatus('Scan failed. Check WiFi and location permission.');
    }
  };

  const start = async () => {
    const ok = await requestPermission();
    if (!ok) { setStatus('Location permission is required for WiFi scans.'); return; }
    samples.current = [];
    setRunning(true);
    setStatus('Scanning...');
    scanOnce();
    timer.current = setInterval(scanOnce, SCAN_INTERVAL_MS);
  };

  const stop = () => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
    setRunning(false);
    setStatus('Stopped');
  };

  useEffect(() => () => { if (timer.current) clearInterval(timer.current); }, []);

  const label = score === null ? 'Collecting samples...' : score > 0.5 ? 'Movement likely' : 'Still';

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <StatusBar style="light" />
      <Text style={styles.title}>RuView Phone</Text>

      <Text style={styles.section}>WiFi presence (no camera)</Text>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.meta}>Score: {score === null ? '-' : score.toFixed(2)}</Text>
      <Text style={styles.meta}>{status}</Text>
      <Button title={running ? 'Stop WiFi' : 'Start WiFi'} onPress={running ? stop : start} />

      <Text style={styles.section}>Camera pose (on phone)</Text>
      <PoseView />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { backgroundColor: '#0b0f14', alignItems: 'center', padding: 24, gap: 12 },
  title: { color: '#e6edf3', fontSize: 24, fontWeight: '700' },
  section: { color: '#e6edf3', fontSize: 16, fontWeight: '600', marginTop: 16 },
  label: { color: '#7ee787', fontSize: 24, fontWeight: '600' },
  meta: { color: '#8b949e', fontSize: 14, textAlign: 'center' },
});
