// On-device pose estimation page (MediaPipe Pose Lite), run inside a WebView.
// Camera frames never leave the phone. The model and WASM load from public CDNs on first start.
export const POSE_HTML = `<!DOCTYPE html>
<html><head><meta name="viewport" content="width=device-width,initial-scale=1">
<style>html,body{margin:0;background:#000;overflow:hidden}video{position:absolute;opacity:0;width:1px;height:1px}</style>
</head><body>
<video id="v" playsinline muted></video>
<script type="module">
const post = (m) => window.ReactNativeWebView.postMessage(JSON.stringify(m));
try {
  const { FilesetResolver, PoseLandmarker } = await import("https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/+esm");
  const fileset = await FilesetResolver.forVisionTasks("https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm");
  const landmarker = await PoseLandmarker.createFromOptions(fileset, {
    baseOptions: { modelAssetPath: "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task" },
    runningMode: "VIDEO",
    numPoses: 1
  });
  const video = document.getElementById("v");
  const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" }, audio: false });
  video.srcObject = stream;
  await video.play();
  post({ type: "ready" });
  let last = 0;
  const loop = () => {
    requestAnimationFrame(loop);
    if (video.readyState < 2) return;
    const now = performance.now();
    if (now - last < 100) return; // about 10 frames per second to save battery
    last = now;
    const r = landmarker.detectForVideo(video, now);
    const lm = r.landmarks && r.landmarks[0];
    post({
      type: "pose",
      points: lm ? lm.map(p => [+p.x.toFixed(3), +p.y.toFixed(3), +((p.visibility ?? 0)).toFixed(2)]) : null
    });
  };
  loop();
} catch (e) {
  post({ type: "error", message: String(e && e.message || e) });
}
</script>
</body></html>`;
