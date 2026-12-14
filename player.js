(() => {
  const get = selector => document.querySelector(selector);
  const audio = get('#audio');
  const play = get('#play');
  const playIcon = get('#play-icon');
  const audioFile = get('#audio-file');
  const restore = get('#restore-music');
  const errorMessage = get('#player-error');
  const toggleCode = get('#toggle-code');
  const codeStream = get('#code-stream');
  const envelope = get('#greeting-envelope');
  const greetingOpening = get('#greeting-opening');
  const greetingLetter = get('#greeting-letter');
  const finishLetter = get('#finish-letter');
  const placeEnvelope = get('#place-envelope');
  const editor = get('#message-editor');
  const input = get('#message-input');
  const letter = get('#letter');
  const defaultSource = audio.getAttribute('src');
  const example = '圣诞快乐\n\n愿你抬头时有星，回家时有灯。\n愿这个冬天，有人与你分享第一场雪。\n\n也愿你把一点暖意，留给自己。';
  const storageKey = 'christmas-snowmen-2026-message';
  const previousStorageKey = 'christmas-tree-2026-message';
  let envelopePlaced = false;
  let codeVisible = true;
  let spread = false;
  let musicRequest = 0;
  let musicUrl;
  let musicFrame = 0;
  let firstOpening = true;
  let message = example;
  let cue;
  let musicPosition = 0;
  let musicWanted = false;
  let pendingPosition = 0;
  let cueStartedAt = 0;
  let audioBlocked = false;

  function playEntrance(name) {
    const source = audio.dataset[name];
    if (!source) return;
    if (!cue) musicPosition = pendingPosition || audio.currentTime;
    cue = name;
    audio.pause();
    pendingPosition = 0;
    audio.loop = false;
    audio.volume = .92;
    audio.src = source;
    cueStartedAt = performance.now();
    syncPlay();
    void startAudio();
  }

  function restoreMusic() {
    musicRequest += 1;
    cue = undefined;
    pendingPosition = musicPosition;
    audio.loop = true;
    audio.volume = .66;
    audio.src = musicUrl || defaultSource;
    audio.load();
    syncPlay();
    if (musicWanted && !audioBlocked) void startAudio();
  }

  try {
    message = localStorage.getItem(storageKey) ?? localStorage.getItem(previousStorageKey) ?? example;
    envelopePlaced = Boolean(message.trim()) &&
      (localStorage.getItem(`${storageKey}-envelope`) ?? localStorage.getItem(`${previousStorageKey}-envelope`)) === 'on';
  } catch { /* Private storage can be unavailable. */ }

  function fillLetter() {
    const graphemes = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter(undefined, {granularity:'grapheme'}) : null;
    const step = Math.min(44, 5200 / Math.max(1, message.length));
    let delay = 0;
    letter.replaceChildren(...message.split(/\n[ \t]*\n+/).map(words => {
      const p = document.createElement('p');
      const tokens = words.match(/\s+|[\x21-\x7e]+|[^\x00-\x7f\s]+/gu) || [];
      for (const token of tokens) {
        if (!token.trim()) {
          p.append(token);
          continue;
        }
        const latin = /^[\x21-\x7e]+$/.test(token);
        const segments = graphemes ? Array.from(graphemes.segment(token), part => part.segment) : Array.from(token);
        const word = latin ? document.createElement('span') : p;
        if (latin) { word.className = 'ink-word'; p.append(word); }
        for (const segment of segments) {
          const mark = document.createElement('span');
          mark.className = 'ink-mark';
          mark.style.setProperty('--ink-delay', `${Math.round(delay)}ms`);
          mark.textContent = segment;
          word.append(mark);
          delay += step;
        }
      }
      delay += Math.min(90, step * 2);
      return p;
    }));
    letter.parentElement.style.setProperty('--finish-delay', `${Math.round(delay + 150)}ms`);
  }

  function updateLayout() {
    const showCode = codeVisible && !spread;
    codeStream.inert = !showCode;
    const { dataset } = document.body;
    dataset.code = showCode ? 'shown' : 'hidden';
    dataset.layout = showCode ? 'code' : 'tree';
    toggleCode.setAttribute('aria-pressed', String(codeVisible));
    toggleCode.textContent = codeVisible ? '隐藏代码' : '显示代码';
    window.winterTree?.setLayout(dataset.layout);
  }


  function openEditor() {
    input.value = message;
    placeEnvelope.checked = envelopePlaced;
    input.setCustomValidity('');
    editor.showModal();
    input.focus();
  }

  function showOpening() {
    if (!window.winterTree) return;
    if (!envelopePlaced) {
      window.winterTree.beginOpening();
      return;
    }
    greetingOpening.classList.remove('unsealed');
    greetingOpening.hidden = false;
    greetingLetter.hidden = true;
    envelope.hidden = false;
    envelope.disabled = false;
    envelope.focus({preventScroll: true});
  }

  envelope.addEventListener('click', async () => {
    envelope.disabled = true;
    greetingOpening.classList.add('unsealed');
    await Promise.allSettled(envelope.getAnimations({subtree: true}).map(animation => animation.finished));
    fillLetter();
    envelope.hidden = true;
    greetingLetter.hidden = false;
    greetingLetter.scrollTop = 0;
    letter.focus({preventScroll: true});
  });
  finishLetter.addEventListener('click', () => {
    greetingOpening.hidden = true;
    window.winterTree.beginOpening();
  });
  document.addEventListener('winter:show-opening', showOpening);
  toggleCode.addEventListener('click', () => {
    codeVisible = !codeVisible;
    updateLayout();
  });
  get('#open-editor').addEventListener('click', openEditor);
  get('#close-editor').addEventListener('click', () => editor.close());
  input.addEventListener('input', () => input.setCustomValidity(''));
  get('#default-message').addEventListener('click', () => {
    input.value = example;
    input.setCustomValidity('');
    input.focus();
  });
  get('#message-form').addEventListener('submit', event => {
    event.preventDefault();
    const text = input.value.trim();
    if (placeEnvelope.checked && !text) {
      input.setCustomValidity('请先写一句祝福。');
      input.reportValidity();
      return;
    }
    message = text;
    envelopePlaced = placeEnvelope.checked;
    try {
      localStorage.setItem(storageKey, message);
      localStorage.setItem(`${storageKey}-envelope`, envelopePlaced ? 'on' : 'off');
    } catch { /* Keep the edit for this session. */ }
    updateLayout();
    editor.close();
  });
  updateLayout();

  const photoEditor = get('#photo-editor');
  const photoFile = get('#photo-file');
  const photoList = get('#photo-list');
  const choosePhotos = get('#choose-photos');
  const photoError = get('#photo-error');
  const photos = [];
  let readingPhotos = false;
  let photoIndex = -1;
  const scatterButton = get('#scatter-tree');
  const photoViewer = get('#photo-viewer');

  function setSpread(active) {
    if (document.body.dataset.scene !== 'tree') return;
    spread = active;
    document.body.dataset.spread = active ? 'on' : 'off';
    scatterButton.textContent = active ? '收拢' : '散开';
    scatterButton.setAttribute('aria-pressed', String(active));
    updateLayout();
    window.winterTree?.setSpread(active);
  }

  let held = false;
  let closePhotoTimer;
  function showPhoto(index, gesture = false) {
    if (index < 0 || index >= photos.length) return;
    clearTimeout(closePhotoTimer);
    held = gesture;
    photoViewer.dataset.held = gesture ? 'true' : 'false';
    photoViewer.classList.remove('returning');
    photoIndex = index;
    const photo = photos[photoIndex];
    get('#enlarged-photo').src = photo.url;
    get('#enlarged-photo').alt = photo.name;
    get('#photo-caption').textContent = `${photoIndex + 1} / ${photos.length} · ${photo.name}`;
    if (!photoViewer.open) photoViewer.showModal();
  }

  function releasePhoto() {
    if (!held) return;
    held = false;
    photoViewer.classList.add('returning');
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) photoViewer.close();
    else closePhotoTimer = setTimeout(() => photoViewer.close(), 245);
  }

  scatterButton.addEventListener('click', () => setSpread(!spread));
  get('#return-photo').addEventListener('click', () => photoViewer.close());
  photoViewer.addEventListener('click', event => {
    if (event.target === photoViewer) photoViewer.close();
  });
  document.addEventListener('winter:photo-selected', ({detail}) => showPhoto(detail));
  photoViewer.addEventListener('close', () => { clearTimeout(closePhotoTimer); held = false; });
  document.addEventListener('winter:opening-reset', () => setSpread(false));
  document.addEventListener('winter:hand', ({ detail }) => {
    if (detail === 'release') { releasePhoto(); return; }
    if (document.body.dataset.scene !== 'tree' || document.querySelector('dialog[open]:not(#photo-viewer)')) return;
    if (detail === 'pinch') {
      if (photos.length) showPhoto((photoIndex + 1) % photos.length, true);
    } else if ((detail === 'open' || detail === 'fist') && (!photoViewer.open || photoViewer.dataset.held === 'true')) {
      setSpread(detail === 'open');
    }
  });
  get('#backdrop').addEventListener('change', ({ target }) => {
    document.body.dataset.backdrop = target.value;
    window.winterTree?.setBackdrop(target.value);
  });
  get('#open-photos').addEventListener('click', () => photoEditor.showModal());
  get('#close-photos').addEventListener('click', () => photoEditor.close());
  choosePhotos.addEventListener('click', () => photoFile.click());

  function syncPhotos() {
    get('#photo-count').textContent = `已选 ${photos.length} 张`;
    choosePhotos.disabled = readingPhotos;
    photoList.replaceChildren(...photos.map((photo, index) => {
      const item = document.createElement('li');
      const thumbnail = document.createElement('img');
      const name = document.createElement('span');
      const remove = document.createElement('button');
      thumbnail.src = photo.url;
      thumbnail.alt = '';
      const preview = document.createElement('button');
      preview.type = 'button';
      preview.className = 'quiet photo-preview';
      preview.setAttribute('aria-label', `查看 ${photo.name}`);
      preview.append(thumbnail);
      preview.addEventListener('click', () => showPhoto(index));
      name.textContent = photo.name;
      remove.type = 'button';
      remove.className = 'quiet';
      remove.textContent = '移除';
      remove.setAttribute('aria-label', `移除 ${photo.name}`);
      remove.addEventListener('click', () => {
        photos.splice(index, 1);
        syncPhotos();
      });
      item.append(preview, name, remove);
      return item;
    }));
    window.winterTree?.setPhotos(photos.map(photo => photo.picture));
  }

  async function preparePhoto(file) {
    const localUrl = URL.createObjectURL(file);
    try {
      const image = new Image();
      image.src = localUrl;
      await image.decode();
      const photo = document.createElement('canvas');
      const ratio = 680 / Math.max(image.width, image.height);
      const width = Math.max(1, Math.round(image.width * ratio));
      const height = Math.max(1, Math.round(image.height * ratio));
      const border = 24;
      photo.width = width + border * 2;
      photo.height = height + border * 2;
      const context = photo.getContext('2d');
      const enamel = context.createLinearGradient(0, 0, photo.width, photo.height);
      enamel.addColorStop(0, '#f9e2a9');
      enamel.addColorStop(.42, '#a46e39');
      enamel.addColorStop(.70, '#eac48b');
      enamel.addColorStop(1, '#956235');
      context.fillStyle = enamel;
      context.fillRect(0, 0, photo.width, photo.height);
      context.strokeStyle = '#5b3725';
      context.lineWidth = 3;
      context.strokeRect(3, 3, photo.width - 6, photo.height - 6);
      context.fillStyle = '#fff0d6';
      context.fillRect(10, 10, photo.width - 20, photo.height - 20);
      context.strokeStyle = '#b99563';
      context.lineWidth = 1;
      context.strokeRect(15, 15, photo.width - 30, photo.height - 30);
      context.fillStyle = '#f9efe3';
      context.fillRect(border, border, width, height);
      context.drawImage(image, border, border, width, height);
      return { name: file.name, picture: photo, url: photo.toDataURL('image/png') };
    } finally {
      URL.revokeObjectURL(localUrl);
    }
  }

  photoFile.addEventListener('change', async () => {
    const files = Array.from(photoFile.files);
    photoFile.value = '';
    if (!files.length || readingPhotos) return;
    readingPhotos = true;
    choosePhotos.disabled = true;
    photoList.inert = true;
    let failures = 0;
    for (const file of files) {
      try { photos.push(await preparePhoto(file)); } catch { failures += 1; }
    }
    photoError.textContent = failures ? `${failures} 张照片无法读取。可以试试 JPG 或 PNG。` : '';
    photoError.hidden = !photoError.textContent;
    photoList.inert = false;
    readingPhotos = false;
    syncPhotos();
  });

  function report(text = '') {
    errorMessage.textContent = text;
    errorMessage.hidden = !text;
  }

  function updateMusicFrame() {
    const playing = !cue && !audio.paused && !audio.ended;
    window.winterTree?.updateMusic({ beat: audio.currentTime * (116 / 60), playing });
    if (playing) musicFrame = requestAnimationFrame(updateMusicFrame);
  }

  function syncPlay() {
    const playing = musicWanted && !audioBlocked;
    const label = playing ? '暂停音乐' : '播放音乐';
    playIcon.textContent = playing ? 'Ⅱ' : '▷';
    play.setAttribute('aria-label', label);
    play.title = label;
    cancelAnimationFrame(musicFrame);
    updateMusicFrame();
  }

  async function startAudio() {
    const request = ++musicRequest;
    try {
      await audio.play();
      if (request === musicRequest) {
        audioBlocked = false;
        syncPlay();
        report();
      }
    } catch (error) {
      if (request === musicRequest && error.name !== 'AbortError') {
        if (error.name === 'NotAllowedError') {
          audioBlocked = true;
          syncPlay();
          return;
        }
        if (cue) {
          restoreMusic();
          return;
        }
        musicWanted = false;
        syncPlay();
        if (musicUrl) report('无法播放所选音乐，请试试其他 MP3 或 WAV。');
      }
    }
  }

  function retryAutoplay(event) {
    if (!audioBlocked || !event.isTrusted || (!cue && !musicWanted) || play.contains(event.target)) return;
    if (cue === 'opening') {
      const elapsed = Math.max(0, (performance.now() - cueStartedAt) / 1000);
      audio.currentTime = Number.isFinite(audio.duration) ? Math.min(elapsed, Math.max(0, audio.duration - .05)) : elapsed;
    }
    audioBlocked = false;
    void startAudio();
  }
  document.addEventListener('click', retryAutoplay);
  document.addEventListener('keydown', retryAutoplay);
  document.addEventListener('pointerdown', event => {
    if (event.pointerType === 'mouse') retryAutoplay(event);
  });
  document.addEventListener('pointerup', event => {
    if (event.pointerType !== 'mouse') retryAutoplay(event);
  });

  // 在没有用户手势的前提下，把所有可能被放行的时机都试一遍：
  // 微信内核就绪、页面重新可见、从后台返回、窗口获得焦点、触摸开始。
  function autoUnlock() {
    if (!audioBlocked || (!cue && !musicWanted)) return;
    if (cue === 'opening') {
      const elapsed = Math.max(0, (performance.now() - cueStartedAt) / 1000);
      audio.currentTime = Number.isFinite(audio.duration) ? Math.min(elapsed, Math.max(0, audio.duration - .05)) : elapsed;
    }
    audioBlocked = false;
    void startAudio();
  }
  const wechatUnlock = () => {
    autoUnlock();
    setTimeout(autoUnlock, 120);
    setTimeout(autoUnlock, 600);
  };
  document.addEventListener('WeixinJSBridgeReady', wechatUnlock, false);
  if (window.WeixinJSBridge) {
    try { window.WeixinJSBridge.invoke('getNetworkType', {}, wechatUnlock); } catch { wechatUnlock(); }
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) autoUnlock(); });
  window.addEventListener('pageshow', autoUnlock);
  window.addEventListener('focus', autoUnlock);
  document.addEventListener('touchstart', autoUnlock, {passive: true});
  setTimeout(autoUnlock, 700);
  setTimeout(autoUnlock, 2200);

  function pickMusic(file) {
    musicRequest += 1;
    const previous = musicUrl;
    musicUrl = file ? URL.createObjectURL(file) : undefined;
    musicPosition = 0;
    if (!cue) restoreMusic();
    if (previous) URL.revokeObjectURL(previous);
    restore.hidden = !musicUrl;
    const name = file?.name || '冬夜小巡游';
    const choose = get('#choose-audio');
    choose.title = name;
    choose.setAttribute('aria-label', `换歌，当前曲目 ${name}`);
    report();
  }

  play.addEventListener('click', () => {
    firstOpening = false;
    musicWanted = audioBlocked || !musicWanted;
    audioBlocked = false;
    if (!cue) {
      if (musicWanted) void startAudio();
      else { musicRequest += 1; audio.pause(); }
    }
    syncPlay();
  });
  document.addEventListener('winter:opening-start', () => {
    if (firstOpening) musicWanted = true;
    playEntrance('opening');
    firstOpening = false;
  });
  document.addEventListener('winter:opening-end', () => {
    if (cue === 'opening' && audio.paused) restoreMusic();
  });
  document.addEventListener('winter:opening-reset', () => { if (cue) restoreMusic(); });
  document.addEventListener('winter:theme-entry', event => playEntrance(event.detail));
  get('#choose-audio').addEventListener('click', () => audioFile.click());
  audioFile.addEventListener('change', () => {
    const file = audioFile.files[0];
    if (file) pickMusic(file);
    audioFile.value = '';
  });
  restore.addEventListener('click', () => pickMusic());
  audio.addEventListener('loadedmetadata', () => {
    if (!cue && pendingPosition > 0) {
      audio.currentTime = Math.min(pendingPosition, audio.duration || pendingPosition);
      pendingPosition = 0;
    }
  });
  audio.addEventListener('ended', () => { if (cue && audio.ended) restoreMusic(); });
  audio.addEventListener('error', () => {
    if (cue) restoreMusic();
    else if (musicUrl) report('所选音乐加载失败。请选择另一个文件或恢复原曲。');
  });
  for (const event of ['play', 'pause', 'ended', 'emptied']) audio.addEventListener(event, syncPlay);
  audio.volume = .66;
  if (document.prerendering) {
    document.addEventListener('prerenderingchange', showOpening, {once: true});
  } else {
    showOpening();
  }

  const code = [
    '// Trace a snow crystal in 3D', 'float spoke = lane * TAU / 6.0;', 'vec3 point = entrancePath(',
    '  kind, lane, param, time);', 'point = mix(point, center, transfer);', '',
    '// Grow the evergreen', 'const GROUND = -3.55;', 'const TOP = 3.53;', 'const evergreen = new THREE.Group();',
    'scene.add(evergreen);', 'const level = (tier + .55) / 30;', 'const width = radius(level);',
    'const branchCount =', '  Math.round(6 + 7 * (1 - level));', 'const tip = Math.pow(along, 5);',
    'addParticle(needles, angle,', '  reach * along, y, light,', '  size, level);', '',
    '// Catch the light in two ribbons', 'const angle = level * TWO_PI', '  * 5.15 + 1.45;',
    'const cross = 2.3 - level', '  * TWO_PI * 3.13;', 'const spark = random() > .88;',
    'makePoints(lights, evergreen,', '  amber, warmGold, .78);', '',
    '// Let the snow and petals drift', 'const fall = .16 + depth * .31;', 'point.y -= time * fall;',
    'const drift = .22 * sin(time);', 'point.x += drift;', 'particle.vy -= delta * 1.36;',
    'sprite.position.y += delta', '  * particle.vy;', 'roses.update(delta, ambient);', '',
    '// Paint fireworks on the sky', 'fireworks.paint(elapsed, framing);', 'camera.lookAt(0, focusHeight, 0);',
    'renderer.render(scene, camera);',
  ];

  const block = document.createElement('pre');
  block.className = 'code-block';
  for (const text of code) {
    const line = document.createElement('code');
    const tokens = text.match(/\/\/.*|\b(?:const|new)\b|\b\w+(?=\()|-?(?:\d*\.)?\d+|[^]/g) || [];
    for (const token of tokens) {
      const type = token.startsWith('//') ? 'note' : /^(const|new)$/.test(token) ? 'key'
        : /^-?[.\d]/.test(token) ? 'value' : /^\w{2,}$/.test(token) ? 'call' : '';
      if (type) {
        const span = document.createElement('span');
        span.className = `token-${type}`;
        span.textContent = token;
        line.append(span);
      } else line.append(token);
    }
    block.append(line);
  }
  get('#code-track').append(block, block.cloneNode(true));
})();
