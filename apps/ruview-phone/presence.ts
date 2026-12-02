// WiFi presence heuristic. Uses RSSI (signal strength) of the strongest nearby
// access point over recent scans. Phones cannot read WiFi channel state (CSI),
// so this is coarse motion/presence only: no pose, no breathing.
// Status: HEURISTIC, not validated on real rooms. Do not treat as measured accuracy.

export interface ScanSample {
  bssid: string;
  level: number; // dBm
  timestamp: number;
}

export function presenceScore(samples: ScanSample[], windowSize = 10): number | null {
  if (samples.length < 3) return null;
  const recent = samples.slice(-windowSize);
  const levels = recent.map((s) => s.level);
  const mean = levels.reduce((a, b) => a + b, 0) / levels.length;
  const mad = levels.reduce((a, b) => a + Math.abs(b - mean), 0) / levels.length;
  // Map mean absolute deviation (dB) to 0..1. Larger swings suggest movement.
  return Math.min(1, mad / 6);
}
