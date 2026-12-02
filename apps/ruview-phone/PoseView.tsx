import { useRef, useState } from 'react';
import { PermissionsAndroid, Platform, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';
import WebView from 'react-native-webview';
import { POSE_HTML } from './pose-html';

// Pairs of MediaPipe pose landmark indices to draw as bones.
const EDGES: [number, number][] = [
  [11, 12], [11, 13], [13, 15], [12, 14], [14, 16],
  [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28],
];
const W = 320;
const H = 240;
const MOVE_THRESHOLD = 0.004; // mean hip-centre shift per frame (normalised units)

type Point = [number, number, number];

export default function PoseView() {
  const [permission, setPermission] = useState<'unknown' | 'denied' | 'granted'>('unknown');
  const [points, setPoints] = useState<Point[] | null>(null);
  const [message, setMessage] = useState('Waiting for camera and model...');
  const [moving, setMoving] = useState<boolean | null>(null);
  const hipHistory = useRef<[number, number][]>([]);

  const askCamera = async () => {
    if (Platform.OS === 'android') {
      const r = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.CAMERA);
      if (r !== PermissionsAndroid.RESULTS.GRANTED) {
        setPermission('denied');
        setMessage('Camera permission denied.');
        return;
      }
    }
    setPermission('granted');
  };

  const onMessage = (raw: string) => {
    let msg: any;
    try { msg = JSON.parse(raw); } catch { return; }
    if (msg.type === 'ready') setMessage('Camera running. Stand back so your body is in view.');
    if (msg.type === 'error') setMessage(`Pose model failed: ${msg.message}`);
    if (msg.type === 'pose') {
      const pts: Point[] | null = msg.points;
      setPoints(pts);
      if (!pts) { setMessage('No person in view.'); setMoving(null); return; }
      const hip: [number, number] = [(pts[23][0] + pts[24][0]) / 2, (pts[23][1] + pts[24][1]) / 2];
      const h = hipHistory.current;
      h.push(hip);
      if (h.length > 15) h.shift();
      if (h.length >= 3) {
        let total = 0;
        for (let i = 1; i < h.length; i++) {
          total += Math.hypot(h[i][0] - h[i - 1][0], h[i][1] - h[i - 1][1]);
        }
        setMoving(total / (h.length - 1) > MOVE_THRESHOLD);
      }
      setMessage('Person detected');
    }
  };

  if (permission !== 'granted') {
    return (
      <View style={styles.box}>
        <Text style={styles.meta}>Camera pose uses your camera. Frames are processed on the phone and not uploaded.</Text>
        <Text style={styles.btn} onPress={askCamera}>Enable camera pose</Text>
        {permission === 'denied' ? <Text style={styles.warn}>Camera permission denied.</Text> : null}
      </View>
    );
  }

  return (
    <View style={styles.box}>
      <View style={styles.stage}>
        <WebView
          source={{ html: POSE_HTML, baseUrl: 'https://localhost/' }}
          javaScriptEnabled
          domStorageEnabled
          mediaPlaybackRequiresUserAction={false}
          onPermissionRequest={(req: any) => req.grant(req.resources)}
          onMessage={(e) => onMessage(e.nativeEvent.data)}
          style={styles.hidden}
        />
        <Svg width={W} height={H} viewBox="0 0 1 1" preserveAspectRatio="xMidYMid meet">
          {points && EDGES.map(([a, b], i) => {
            const p = points[a]; const q = points[b];
            if (p[2] < 0.5 || q[2] < 0.5) return null;
            return <Line key={i} x1={1 - p[0]} y1={p[1]} x2={1 - q[0]} y2={q[1]} stroke="#7ee787" strokeWidth={0.01} />;
          })}
          {points && points.map((p, i) => (p[2] >= 0.5 ? <Circle key={i} cx={1 - p[0]} cy={p[1]} r={0.012} fill="#58a6ff" /> : null))}
        </Svg>
      </View>
      <Text style={styles.meta}>{message}</Text>
      <Text style={styles.meta}>
        {moving === null ? 'Motion: collecting...' : moving ? 'Motion: moving' : 'Motion: still'}
      </Text>
      <Text style={styles.warn}>
        Camera-based estimate on the phone. Not camera-free and not validated; results are not measured accuracy.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', gap: 8, width: '100%' },
  stage: { width: W, height: H, backgroundColor: '#000', borderRadius: 8, overflow: 'hidden' },
  hidden: { position: 'absolute', width: 1, height: 1, opacity: 0 },
  btn: { color: '#58a6ff', fontSize: 16, padding: 8 },
  meta: { color: '#8b949e', fontSize: 14, textAlign: 'center' },
  warn: { color: '#d29922', fontSize: 12, textAlign: 'center' },
});
