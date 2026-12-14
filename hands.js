(() => {
  const button = document.querySelector('#gesture-toggle');
  const status = document.querySelector('#gesture-status');
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.autoplay = true;
  video.tabIndex = -1;
  video.setAttribute('aria-hidden', 'true');
  video.className = 'gesture-camera';
  document.body.append(video);
  const input = document.createElement('canvas');
  const context = input.getContext('2d', {alpha: false});
  let tracker;
  let stream;
  let active = false;
  let session = 0;
  let loadingTracker;
  let request;
  let lastFrame = 0;
  let lastVideo = -1;
  let candidate;
  let since = 0;
  let accepted;

  const emit = detail => document.dispatchEvent(new CustomEvent('winter:hand', {detail}));

  function show(message, state = '') {
    status.hidden = !message;
    status.textContent = message;
    status.dataset.state = state;
  }

  function classify(points) {
    if (!points) return '';
    const distance = (a, b) => Math.hypot(points[a].x - points[b].x, points[a].y - points[b].y,
      (points[a].z - points[b].z) * .7);
    const palm = Math.max(distance(0, 9), distance(5, 17), 1e-4);
    const extendsFinger = tip => distance(0, tip) > distance(0, tip - 2) + palm * .16;
    const curled = tip => distance(0, tip) < distance(0, tip - 2) + palm * .055;
    const other = [12, 16, 20];
    const openCount = [8, ...other].filter(extendsFinger).length;
    const pinchGap = distance(4, 8) / palm;
    if (pinchGap < (accepted === 'pinch' ? .31 : .24) && (other.some(extendsFinger) || distance(0, 8) > palm * 1.14)) return 'pinch';
    if (openCount === 4 && pinchGap > .34) return 'open';
    if ([8, ...other].every(curled)) return 'fist';
    return '';
  }

  function loadTracker() {
    if (loadingTracker) return loadingTracker;
    loadingTracker = (async () => {
      // The deferred data script can still be downloading on a slow connection.
      if (!window.winterGestureAssets && document.readyState !== 'complete' &&
          document.querySelector('script[src$="gesture-assets.js"]')) {
        await new Promise(resolve => window.addEventListener('load', resolve, {once: true}));
      }
      const packed = window.winterGestureAssets;
      async function asset(name) {
        let bytes;
        if (packed?.[name]) {
          const encoded = packed[name];
          if (Uint8Array.fromBase64) bytes = Uint8Array.fromBase64(encoded);
          else {
            const padding = encoded.endsWith('==') ? 2 : encoded.endsWith('=') ? 1 : 0;
            bytes = new Uint8Array(encoded.length / 4 * 3 - padding);
            for (let offset = 0; offset < encoded.length; offset += 65536) {
              const chunk = atob(encoded.slice(offset, offset + 65536));
              for (let i = 0; i < chunk.length; i++) bytes[offset / 4 * 3 + i] = chunk.charCodeAt(i);
            }
          }
        } else {
          const response = await fetch(new URL('vendor/vision/' + name, document.baseURI));
          if (!response.ok) throw new Error(`HTTP ${response.status} · ${name}`);
          bytes = new Uint8Array(await response.arrayBuffer());
        }
        const signature = name.endsWith('.wasm') ? [0, 97, 115, 109] : [0, 0, 80, 75];
        if (!signature.every((value, i) => bytes[i] === value)) throw new Error('分享页缺少有效的手势资源');
        return bytes;
      }
      let phase = '读取识别组件';
      try {
        const { HandLandmarker, wasmFactory } = window.winterVision || {};
        if (!HandLandmarker || !wasmFactory) throw new Error('缺少浏览器识别组件，请重新下载完整项目');
        if (!packed && location.protocol === 'file:') throw new Error('请打开完整的 christmas-2026.html');
        phase = '读取手部模型文件';
        const [model, wasmBinary] = await Promise.all([asset('hand_landmarker.task'), asset('vision_wasm_nosimd_internal.wasm')]);
        phase = '初始化浏览器识别引擎';
        const modelCanvas = document.createElement('canvas');
        modelCanvas.width = modelCanvas.height = 1;
        window.ModuleFactory = options => wasmFactory({ ...options, wasmBinary });
        tracker = await HandLandmarker.createFromOptions({wasmBinaryPath: 'vision_wasm_nosimd_internal.wasm'}, {
          canvas: modelCanvas, baseOptions: {modelAssetBuffer: model, delegate: 'CPU'}, runningMode: 'VIDEO', numHands: 1,
          minHandDetectionConfidence: .58, minHandPresenceConfidence: .56, minTrackingConfidence: .55,
        });
        window.winterGestureAssets = undefined;
      } catch (error) {
        throw new Error(`${phase}失败（${error?.message || error?.type || String(error)}）`);
      } finally {
        window.ModuleFactory = undefined;
      }
    })().catch(error => {
      loadingTracker = undefined;
      throw error;
    });
    return loadingTracker;
  }

  function stop(message = '', state = '') {
    session += 1;
    active = false;
    button.setAttribute('aria-pressed', 'false');
    cancelAnimationFrame(request);
    for (const track of stream?.getTracks() || []) track.stop();
    stream = undefined;
    video.srcObject = null;
    if (accepted === 'pinch') emit('release');
    candidate = accepted = undefined;
    show(message, state);
  }

  function tick(now) {
    if (!active) return;
    request = requestAnimationFrame(tick);
    if (now - lastFrame < 95 || video.readyState < 2 || video.currentTime === lastVideo) return;
    lastFrame = now;
    lastVideo = video.currentTime;
    try {
      context.drawImage(video, 0, 0, input.width, input.height);
      const result = tracker.detectForVideo(input, now);
      const hand = result.landmarks[0];
      const next = classify(hand);
      if (next !== candidate) { candidate = next; since = now; }
      if (candidate !== accepted && now - since >= (candidate === 'pinch' ? 140 : 180)) {
        const wasPinch = accepted === 'pinch';
        accepted = candidate;
        if (wasPinch) emit('release');
        if (accepted) emit(accepted);
      }
    } catch (error) {
      status.title = error.message;
      stop('相机已启动，但手部识别中断。请重新开启手势。', 'tracking-error');
    }
  }

  function cameraProblem(error) {
    switch (error.name) {
      case 'NotAllowedError':
      case 'SecurityError':
        return '相机权限被拒绝。请在系统和浏览器的网站设置中允许使用相机。';
      case 'NotFoundError':
        return '没有找到相机。请连接摄像头，或检查系统是否启用了相机。';
      case 'NotReadableError':
      case 'AbortError':
        return '相机无法取流。请关闭其他正在使用相机的软件，再重新开启手势。';
      default:
        return '相机启动失败。请检查相机设置，再用系统浏览器重试。';
    }
  }

  async function openCamera() {
    const options = {facingMode: 'user', width: {ideal: 480}, height: {ideal: 360}, frameRate: {ideal: 18, max: 24}};
    try {
      return await navigator.mediaDevices.getUserMedia({audio: false, video: options});
    } catch (error) {
      if (!['OverconstrainedError', 'ConstraintNotSatisfiedError'].includes(error.name)) throw error;
      return navigator.mediaDevices.getUserMedia({audio: false, video: true});
    }
  }

  async function startVideo() {
    let timeout;
    try {
      await Promise.race([video.play(), new Promise((_, reject) => {
        timeout = setTimeout(() => reject(new Error('相机没有返回可播放的视频')), 7000);
      })]);
      if (!video.videoWidth || !video.videoHeight) throw new Error('视频尺寸为零');
    } finally {
      clearTimeout(timeout);
    }
  }

  async function start() {
    if (!navigator.mediaDevices?.getUserMedia) {
      show(isSecureContext ? '当前浏览器不支持相机。请用系统浏览器打开链接。'
        : '使用相机需要 HTTPS 链接或 localhost。', 'camera-unavailable');
      return;
    }
    const cameraPolicy = document.permissionsPolicy || document.featurePolicy;
    if (cameraPolicy?.allowsFeature?.('camera') === false) {
      show('当前页面禁止使用相机。请在系统浏览器中直接打开链接。', 'camera-policy');
      return;
    }
    active = true;
    const attempt = ++session;
    button.setAttribute('aria-pressed', 'true');
    status.removeAttribute('title');
    show('正在请求相机权限…', 'camera-starting');
    let step = 'camera';
    try {
      const camera = await openCamera();
      if (attempt !== session) { camera.getTracks().forEach(track => track.stop()); return; }
      stream = camera;
      video.srcObject = stream;
      step = 'video';
      await startVideo();
      if (attempt !== session) return;
      step = 'model';
      show('相机已打开，正在加载手部模型…', 'model-loading');
      await loadTracker();
      if (attempt !== session) return;
      const scale = Math.min(1, 320 / Math.max(video.videoWidth, video.videoHeight));
      input.width = Math.max(1, Math.round(video.videoWidth * scale));
      input.height = Math.max(1, Math.round(video.videoHeight * scale));
      lastVideo = -1;
      show('张掌散开 · 握拳收拢 · 捏住放大照片', 'ready');
      request = requestAnimationFrame(tick);
    } catch (error) {
      if (attempt !== session) return;
      status.title = `${error.name}: ${error.message}`;
      if (step === 'camera') stop(cameraProblem(error), 'camera-error');
      else if (step === 'video') stop('相机权限已允许，但没有读到画面。请关闭其他占用相机的应用后重试。', 'video-error');
      else {
        stop('手势资源加载失败，相机已关闭。请刷新重试，或打开完整的单文件版。', 'model-error');
      }
    }
  }

  button.addEventListener('click', () => active ? stop() : void start());
  window.addEventListener('pagehide', () => stop());
})();
