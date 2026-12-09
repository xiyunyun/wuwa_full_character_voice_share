(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const SETTINGS_KEY = 'wuwa-voice-settings';
  const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2];
  const ICON_PLAY = '<path d="M8 5v14l11-7z"/>';
  const ICON_PAUSE = '<path d="M7 5h4v14H7zM13 5h4v14h-4z"/>';
  const ICON_VOLUME = '<path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/>';
  const ICON_MUTE = '<path d="M11 5 6 9H3v6h3l5 4z"/><path d="m16 9 5 6"/><path d="m21 9-5 6"/>';
  const ICON_SUN = '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>';
  const ICON_MOON = '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>';
  const ICON_FOLDER = '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>';
  const ICON_WIN_MAX = '<rect x="5" y="5" width="14" height="14" rx="2"/>';
  const ICON_WIN_RESTORE = '<rect x="8" y="8" width="11" height="11" rx="2"/><path d="M5 15V5h10"/>';

  const els = {
    charList: $('char-list'),
    charSearch: $('char-search'),
    charFoot: $('char-foot'),
    headAvatar: $('head-avatar'),
    headName: $('head-name'),
    headSub: $('head-sub'),
    fileSearch: $('file-search'),
    fileList: $('file-list'),
    playerEmpty: $('player-empty'),
    player: $('player'),
    trackChip: $('track-chip'),
    trackTitle: $('track-title'),
    trackMeta: $('track-meta'),
    wave: $('wave'),
    waveHint: $('wave-hint'),
    btnPrev: $('btn-prev'),
    btnPlay: $('btn-play'),
    btnNext: $('btn-next'),
    playIcon: $('play-icon'),
    timeCur: $('time-cur'),
    timeDur: $('time-dur'),
    btnMute: $('btn-mute'),
    muteIcon: $('mute-icon'),
    volume: $('volume'),
    btnSpeed: $('btn-speed'),
    btnLoopOne: $('btn-loop-one'),
    btnLoopList: $('btn-loop-list'),
    lyricText: $('lyric-text'),
    btnCopy: $('btn-copy'),
    btnTheme: $('btn-theme'),
    btnRoot: $('btn-root'),
    winMin: $('btn-win-min'),
    winMax: $('btn-win-max'),
    winClose: $('btn-win-close'),
    noticeWrap: $('notice-wrap'),
    btnNotice: $('btn-notice'),
    toast: $('toast'),
    audio: $('audio'),
    selectionBar: $('selection-bar'),
    selRange: $('sel-range'),
    selDur: $('sel-dur'),
    btnSelClear: $('btn-sel-clear'),
    btnSelExport: $('btn-sel-export'),
    exportModal: $('export-modal'),
    exportRange: $('export-range'),
    mp3Row: $('mp3-row'),
    formatGroup: $('format-group'),
    bitrateGroup: $('bitrate-group'),
    btnExportClose: $('btn-export-close'),
    btnExportCancel: $('btn-export-cancel'),
    btnExportConfirm: $('btn-export-confirm'),
  };

  const state = {
    chars: [],
    root: '',
    char: null,
    meta: null,
    trackIndex: -1,
    charFilter: '',
    fileFilter: '',
    peaks: null,
    peaksUrl: '',
    peaksCache: new Map(),
    audioCtx: null,
    colors: { accent: '#3f7cfa', wave: 'rgba(110,124,148,.28)' },
    dragging: false,
    pointerStart: null,
    selection: null,
    exporting: false,
    raf: 0,
    metaReq: 0,
    settings: {
      theme: 'auto',
      speed: 1,
      volume: 0.8,
      loopOne: false,
      loopList: false,
      muted: false,
      exportFormat: 'wav',
      exportKbps: 192,
    },
  };

  const canvas = els.wave;
  const g = canvas.getContext('2d');

  // ---------- 工具 ----------
  function fmtTime(sec) {
    if (!Number.isFinite(sec) || sec < 0) return '0:00';
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${String(s).padStart(2, '0')}`;
  }

  function div(cls) {
    const el = document.createElement('div');
    if (cls) el.className = cls;
    return el;
  }

  function loadSettings() {
    try {
      const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}');
      state.settings = { ...state.settings, ...saved };
    } catch {
      // 使用默认设置
    }
  }

  function saveSettings() {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(state.settings));
    } catch {
      // 忽略写入失败
    }
  }

  let toastTimer = 0;
  function toast(msg) {
    els.toast.textContent = msg;
    els.toast.hidden = false;
    requestAnimationFrame(() => els.toast.classList.add('show'));
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      els.toast.classList.remove('show');
      setTimeout(() => {
        els.toast.hidden = true;
      }, 220);
    }, 1800);
  }

  function charAvatarUrl(char) {
    return `/voices/${encodeURIComponent(char.name)}/${encodeURIComponent(char.avatar || '头像.png')}`;
  }

  function trackUrl(line) {
    const parts = line.file.split('/').map((s) => encodeURIComponent(s));
    return `/voices/${encodeURIComponent(state.char.name)}/${parts.join('/')}`;
  }

  function setAvatar(el, name, url) {
    el.replaceChildren();
    const fallback = document.createElement('span');
    fallback.textContent = (name || '?').trim().charAt(0);
    el.append(fallback);
    if (!url) return;
    const img = new Image();
    img.alt = name || '';
    img.draggable = false;
    img.loading = 'lazy';
    img.onerror = () => img.remove();
    img.src = url;
    el.append(img);
  }

  // ---------- 主题 ----------
  const media = window.matchMedia('(prefers-color-scheme: dark)');

  function readColors() {
    const cs = getComputedStyle(document.documentElement);
    state.colors.accent = cs.getPropertyValue('--accent').trim() || '#3f7cfa';
    state.colors.wave = cs.getPropertyValue('--wave').trim() || 'rgba(110,124,148,.28)';
  }

  function applyTheme() {
    const mode = state.settings.theme;
    const dark = mode === 'dark' || (mode === 'auto' && media.matches);
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    els.btnTheme.innerHTML = `<svg viewBox="0 0 24 24" class="ic">${dark ? ICON_MOON : ICON_SUN}</svg>`;
    els.btnTheme.title = `切换主题（当前：${dark ? '深色' : '浅色'}${mode === 'auto' ? '，跟随系统' : ''}）`;
    readColors();
    if (state.peaks) drawWave(currentProgress());
  }

  function cycleTheme() {
    // 按当前实际外观直接切换，点击一次必定换色
    const current = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
    const next = current === 'dark' ? 'light' : 'dark';
    state.settings.theme = next;
    saveSettings();
    applyTheme();
    toast(next === 'dark' ? '已切换深色主题' : '已切换浅色主题');
  }

  // ---------- 窗口控制 ----------
  function setMaximizedIcon(maximized) {
    els.winMax.innerHTML = `<svg viewBox="0 0 24 24" class="ic">${
      maximized ? ICON_WIN_RESTORE : ICON_WIN_MAX
    }</svg>`;
    els.winMax.title = maximized ? '还原' : '最大化';
  }

  media.addEventListener('change', () => {
    if (state.settings.theme === 'auto') applyTheme();
  });

  // ---------- 角色与文件列表 ----------
  async function loadManifest() {
    try {
      const res = await fetch('/api/manifest');
      const data = await res.json();
      state.chars = Array.isArray(data.characters) ? data.characters : [];
      state.root = data.root || '';
    } catch {
      state.chars = [];
      state.root = '';
    }
    renderChars();
    if (state.chars.length) {
      await selectChar(state.chars[0]);
    } else {
      showNoData();
    }
  }

  function showNoData() {
    els.headName.textContent = '未找到语音目录';
    els.headSub.textContent = '点击右上角文件夹图标选择目录';
    els.headAvatar.replaceChildren(document.createTextNode('?'));
    els.fileList.replaceChildren();
    const tip = div('list-tip');
    tip.textContent = '当前目录没有角色数据。请选择包含 manifest.json / 角色文件夹的语音目录。';
    els.fileList.append(tip);
    els.player.hidden = true;
    els.playerEmpty.hidden = false;
    els.charFoot.replaceChildren();
    const left = document.createElement('span');
    left.textContent = '0 位角色';
    const right = document.createElement('span');
    right.textContent = state.root;
    right.title = state.root;
    els.charFoot.append(left, right);
  }

  function renderChars() {
    const q = state.charFilter.trim().toLowerCase();
    const list = state.chars.filter(
      (c) => !q || c.name.toLowerCase().includes(q) || (c.id || '').toLowerCase().includes(q),
    );
    els.charList.replaceChildren();
    if (!list.length) {
      const tip = div('list-tip');
      tip.textContent = state.chars.length ? '没有匹配的角色' : '未找到角色数据';
      els.charList.append(tip);
    }
    for (const c of list) {
      const item = div('char');
      item.dataset.name = c.name;
      if (state.char && state.char.name === c.name) item.classList.add('active');

      const avatar = div('avatar');
      avatar.dataset.role = 'avatar';
      setAvatar(avatar, c.name, charAvatarUrl(c));

      const name = div('char-name');
      name.textContent = c.name;

      const count = div('char-count');
      const total = (c.daily || 0) + (c.battle || 0);
      count.textContent = total ? String(total) : '';

      item.append(avatar, name, count);
      item.addEventListener('click', () => selectChar(c));
      els.charList.append(item);
    }

    const left = document.createElement('span');
    left.textContent = `${state.chars.length} 位角色`;
    const right = document.createElement('span');
    right.textContent = state.root;
    right.title = state.root;
    els.charFoot.replaceChildren(left, right);
  }

  function markActiveChar() {
    for (const el of els.charList.querySelectorAll('.char')) {
      el.classList.toggle('active', !!state.char && el.dataset.name === state.char.name);
    }
  }

  async function selectChar(char) {
    if (!char) return;
    state.char = char;
    markActiveChar();
    els.headName.textContent = char.name;
    els.headSub.textContent = '读取中…';
    setAvatar(els.headAvatar, char.name, charAvatarUrl(char));
    state.fileFilter = '';
    els.fileSearch.value = '';

    const token = ++state.metaReq;
    let meta = null;
    try {
      const res = await fetch(`/api/meta?folder=${encodeURIComponent(char.name)}`);
      if (res.ok) meta = await res.json();
    } catch {
      meta = null;
    }
    if (token !== state.metaReq) return;

    if (!meta || !Array.isArray(meta.lines)) {
      state.meta = null;
      state.trackIndex = -1;
      els.headSub.textContent = '读取失败';
      els.fileList.replaceChildren();
      const tip = div('list-tip');
      tip.textContent = '无法读取该角色的 meta.json';
      els.fileList.append(tip);
      resetPlayer();
      return;
    }

    state.meta = meta;
    state.trackIndex = -1;
    const daily = meta.lines.filter((l) => l.category === '日常语音').length;
    const battle = meta.lines.filter((l) => l.category === '战斗语音').length;
    els.headSub.textContent = `${daily} 条日常 · ${battle} 条战斗`;
    renderFiles();

    if (meta.lines.length) {
      selectTrack(0);
    } else {
      resetPlayer();
    }
  }

  function renderFiles() {
    els.fileList.replaceChildren();
    if (!state.meta) return;
    const q = state.fileFilter.trim().toLowerCase();
    const lines = state.meta.lines;
    const groups = ['日常语音', '战斗语音', '其他语音'];
    let shown = 0;

    for (const group of groups) {
      const entries = [];
      lines.forEach((line, index) => {
        if (line.category !== group) return;
        if (q && !(line.title || '').toLowerCase().includes(q) && !(line.text || '').toLowerCase().includes(q)) {
          return;
        }
        entries.push({ line, index });
      });
      if (!entries.length) continue;
      shown += entries.length;

      const head = div('section-head' + (group === '战斗语音' ? ' sub' : ''));
      const label = document.createElement('span');
      const dot = document.createElement('i');
      dot.className = 'dot';
      label.append(dot, document.createTextNode(group));
      const badge = document.createElement('span');
      badge.className = 'badge';
      badge.textContent = String(entries.length);
      head.append(label, badge);
      els.fileList.append(head);

      for (const { line, index } of entries) {
        const item = div('file-item');
        item.dataset.index = String(index);
        if (index === state.trackIndex) item.classList.add('active');

        const num = document.createElement('span');
        num.className = 'file-num';
        const m = /^(\d+)/.exec((line.file.split('/').pop() || '').trim());
        num.textContent = m ? m[1] : String(index + 1);

        const title = div('file-title');
        title.textContent = line.title || '未命名';

        const dur = div('file-dur');
        dur.textContent = fmtTime(line.duration);

        const openBtn = document.createElement('button');
        openBtn.type = 'button';
        openBtn.className = 'file-open';
        openBtn.title = '打开文件所在位置';
        openBtn.innerHTML = `<svg viewBox="0 0 24 24" class="ic">${ICON_FOLDER}</svg>`;
        openBtn.addEventListener('click', async (ev) => {
          ev.stopPropagation();
          if (!window.voiceApp || !window.voiceApp.revealFile) {
            toast('请通过桌面应用使用此功能');
            return;
          }
          const ok = await window.voiceApp.revealFile(`${state.char.name}/${line.file}`);
          if (!ok) toast('无法定位该文件');
        });

        item.append(num, title, dur, openBtn);
        item.addEventListener('click', () => selectTrack(index, { autoplay: !els.audio.paused }));
        els.fileList.append(item);
      }
    }

    if (!shown) {
      const tip = div('list-tip');
      tip.textContent = q ? '没有匹配的台词' : '这个角色还没有语音';
      els.fileList.append(tip);
    }
  }

  function markActiveFile() {
    for (const el of els.fileList.querySelectorAll('.file-item')) {
      el.classList.toggle('active', Number(el.dataset.index) === state.trackIndex);
    }
  }

  // ---------- 选区与导出 ----------
  function ratioFromX(clientX) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width) return 0;
    return Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
  }

  function clearSelection() {
    state.selection = null;
    state.pointerStart = null;
    updateSelectionUI();
    drawWave(currentProgress());
  }

  function updateSelectionUI() {
    const sel = state.selection;
    const valid = sel && sel.end - sel.start >= 0.1;
    els.selectionBar.hidden = !valid;
    if (!valid) {
      els.btnPlay.title = els.audio.paused ? '播放（空格）' : '暂停（空格）';
      canvas.style.cursor = 'pointer';
      return;
    }
    els.selRange.textContent = `${fmtTime(sel.start)} - ${fmtTime(sel.end)}`;
    els.selDur.textContent = `${(sel.end - sel.start).toFixed(1)} 秒`;
    els.btnPlay.title = els.audio.paused ? '播放选区（空格）' : '暂停（空格）';
  }

  function sanitizeFileName(name) {
    return String(name)
      .replace(/[\\/:*?"<>|]/g, '·')
      .replace(/\s+/g, ' ')
      .trim();
  }

  async function decodeSlice(line, start, end) {
    const res = await fetch(trackUrl(line));
    if (!res.ok) throw new Error('无法读取音频文件');
    const data = await res.arrayBuffer();
    const ac = await getAudioContext();
    const decoded = await ac.decodeAudioData(data);
    const rate = decoded.sampleRate;
    const from = Math.max(0, Math.floor(start * rate));
    const to = Math.min(decoded.length, Math.ceil(end * rate));
    if (to <= from) throw new Error('选区太短');
    const length = to - from;
    const channels = [];
    for (let ch = 0; ch < decoded.numberOfChannels; ch++) {
      const part = new Float32Array(length);
      part.set(decoded.getChannelData(ch).subarray(from, to));
      channels.push(part);
    }
    return { channels, sampleRate: rate };
  }

  function renderFormatUI() {
    for (const btn of els.formatGroup.querySelectorAll('.seg-item')) {
      btn.classList.toggle('active', btn.dataset.format === state.settings.exportFormat);
    }
    for (const btn of els.bitrateGroup.querySelectorAll('.seg-item')) {
      btn.classList.toggle('active', Number(btn.dataset.kbps) === state.settings.exportKbps);
    }
    els.mp3Row.hidden = state.settings.exportFormat !== 'mp3';
  }

  function openExportModal() {
    const sel = state.selection;
    const line = state.meta && state.meta.lines[state.trackIndex];
    if (!sel || sel.end - sel.start < 0.1 || !line) return;
    els.exportRange.textContent = `${state.char.name} · ${line.title} · ${fmtTime(sel.start)} - ${fmtTime(
      sel.end,
    )}（${(sel.end - sel.start).toFixed(1)} 秒）`;
    renderFormatUI();
    els.exportModal.hidden = false;
  }

  function closeExportModal() {
    if (state.exporting) return;
    els.exportModal.hidden = true;
  }

  function setExporting(busy) {
    state.exporting = busy;
    els.btnExportConfirm.disabled = busy;
    els.btnExportCancel.disabled = busy;
    els.btnExportClose.disabled = busy;
    els.btnExportConfirm.textContent = busy ? '导出中…' : '选择位置并导出';
  }

  async function doExport() {
    if (state.exporting) return;
    const sel = state.selection;
    const line = state.meta && state.meta.lines[state.trackIndex];
    if (!sel || !line) return;
    if (!window.voiceApp || !window.voiceApp.chooseExportPath) {
      toast('请通过桌面应用导出');
      return;
    }
    if (!window.WuWaCodec) {
      toast('导出模块未加载');
      return;
    }
    const format = state.settings.exportFormat;
    const kbps = state.settings.exportKbps;
    const base = sanitizeFileName(
      `${state.char.name}_${line.title}_${fmtTime(sel.start).replace(':', '-')}-${fmtTime(sel.end).replace(
        ':',
        '-',
      )}`,
    );
    const filePath = await window.voiceApp.chooseExportPath({
      defaultName: `${base}.${format}`,
      format,
    });
    if (!filePath) return;

    setExporting(true);
    try {
      const { channels, sampleRate } = await decodeSlice(line, sel.start, sel.end);
      const bytes =
        format === 'mp3'
          ? WuWaCodec.encodeMp3(channels, sampleRate, kbps)
          : WuWaCodec.encodeWav(channels, sampleRate);
      const result = await window.voiceApp.writeExport({ filePath, data: bytes });
      if (result && result.ok) {
        setExporting(false);
        closeExportModal();
        toast('已导出：' + result.filePath);
      } else {
        toast('导出失败：' + ((result && result.error) || '未知错误'));
      }
    } catch (e) {
      toast('导出失败：' + (e && e.message ? e.message : '未知错误'));
    } finally {
      if (state.exporting) setExporting(false);
    }
  }

  // ---------- 播放 ----------
  function resetPlayer() {
    els.audio.pause();
    els.audio.removeAttribute('src');
    state.trackIndex = -1;
    state.peaks = null;
    state.peaksUrl = '';
    state.selection = null;
    state.pointerStart = null;
    updateSelectionUI();
    closeExportModal();
    els.player.hidden = true;
    els.playerEmpty.hidden = false;
    clearCanvas();
  }

  function selectTrack(index, opts = {}) {
    if (!state.meta) return;
    const line = state.meta.lines[index];
    if (!line) return;

    state.trackIndex = index;
    state.selection = null;
    state.pointerStart = null;
    updateSelectionUI();
    closeExportModal();
    markActiveFile();
    const active = els.fileList.querySelector(`.file-item[data-index="${index}"]`);
    if (active) active.scrollIntoView({ block: 'nearest' });

    els.playerEmpty.hidden = true;
    els.player.hidden = false;
    els.trackChip.textContent = line.category || '语音';
    els.trackChip.classList.toggle('battle', line.category === '战斗语音');
    els.trackTitle.textContent = line.title || '未命名';
    els.trackMeta.textContent = [line.event, fmtTime(line.duration)].filter(Boolean).join(' · ');
    els.lyricText.textContent = line.text || '（暂无台词文本）';
    els.lyricText.scrollTop = 0;
    els.timeCur.textContent = '0:00';
    els.timeDur.textContent = fmtTime(line.duration);

    const url = trackUrl(line);
    state.peaks = null;
    state.peaksUrl = url;
    els.waveHint.hidden = false;
    els.waveHint.textContent = '加载波形…';
    clearCanvas();

    els.audio.pause();
    els.audio.src = url;
    els.audio.playbackRate = state.settings.speed;
    els.audio.volume = state.settings.volume;
    els.audio.muted = state.settings.muted;
    setPlayState(false);
    updateNavButtons();
    fitCanvas();
    loadPeaks(url);

    if (opts.autoplay === true) play();
  }

  async function play() {
    if (state.trackIndex < 0) return;
    const sel = state.selection;
    if (sel && sel.end - sel.start >= 0.1) {
      if (els.audio.currentTime < sel.start || els.audio.currentTime >= sel.end) {
        els.audio.currentTime = sel.start;
      }
    }
    try {
      await els.audio.play();
    } catch (e) {
      toast('无法播放：' + (e && e.message ? e.message : '未知错误'));
    }
  }

  function togglePlay() {
    if (state.trackIndex < 0) return;
    if (els.audio.paused) play();
    else els.audio.pause();
  }

  function setPlayState(playing) {
    els.playIcon.innerHTML = playing ? ICON_PAUSE : ICON_PLAY;
    els.btnPlay.title = playing
      ? '暂停（空格）'
      : state.selection
        ? '播放选区（空格）'
        : '播放（空格）';
  }

  function updateNavButtons() {
    const lines = state.meta ? state.meta.lines : [];
    els.btnPrev.disabled = state.trackIndex <= 0;
    els.btnNext.disabled = state.trackIndex < 0 || state.trackIndex >= lines.length - 1;
  }

  function go(dir) {
    if (!state.meta || state.trackIndex < 0) return;
    const lines = state.meta.lines;
    let i = state.trackIndex + dir;
    if (i < 0) i = 0;
    if (i >= lines.length) i = lines.length - 1;
    if (i === state.trackIndex) return;
    selectTrack(i, { autoplay: !els.audio.paused });
  }

  function currentDuration() {
    const d = els.audio.duration;
    if (Number.isFinite(d) && d > 0) return d;
    const line = state.meta && state.meta.lines[state.trackIndex];
    return line && line.duration ? line.duration : 0;
  }

  function currentProgress() {
    const d = currentDuration();
    if (!d) return 0;
    return Math.min(1, (els.audio.currentTime || 0) / d);
  }

  function updateTime() {
    els.timeCur.textContent = fmtTime(els.audio.currentTime || 0);
    const d = currentDuration();
    if (d) els.timeDur.textContent = fmtTime(d);
  }

  function startTick() {
    cancelAnimationFrame(state.raf);
    const loop = () => {
      if (els.audio.paused) return;
      const sel = state.selection;
      if (sel && sel.end - sel.start >= 0.1 && els.audio.currentTime >= sel.end) {
        els.audio.currentTime = sel.start;
      }
      drawWave(currentProgress());
      updateTime();
      state.raf = requestAnimationFrame(loop);
    };
    state.raf = requestAnimationFrame(loop);
  }

  // ---------- 波形 ----------
  function fitCanvas() {
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (state.peaks) drawWave(currentProgress());
  }

  function clearCanvas() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    g.clearRect(0, 0, w, h);
  }

  function roundRect(x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    g.beginPath();
    g.moveTo(x + radius, y);
    g.arcTo(x + w, y, x + w, y + h, radius);
    g.arcTo(x + w, y + h, x, y + h, radius);
    g.arcTo(x, y + h, x, y, radius);
    g.arcTo(x, y, x + w, y, radius);
    g.closePath();
  }

  function drawWave(progress = 0) {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    g.clearRect(0, 0, w, h);
    const peaks = state.peaks;
    if (!peaks || !peaks.length) return;

    const duration = currentDuration();
    const sel = state.selection;
    let selX1 = 0;
    let selX2 = 0;
    if (sel && duration > 0) {
      selX1 = (Math.max(0, Math.min(duration, sel.start)) / duration) * w;
      selX2 = (Math.max(0, Math.min(duration, sel.end)) / duration) * w;
      g.save();
      g.globalAlpha = 0.14;
      g.fillStyle = state.colors.accent;
      g.fillRect(selX1, 0, Math.max(1, selX2 - selX1), h);
      g.restore();
    }

    const n = peaks.length;
    const slot = w / n;
    const bw = Math.max(1.5, slot * 0.62);
    const mid = h / 2;
    const playedX = progress * w;
    const hasSel = !!(sel && duration > 0 && sel.end > sel.start);
    const selStartRatio = hasSel ? sel.start / duration : 0;
    const selEndRatio = hasSel ? sel.end / duration : 0;
    for (let i = 0; i < n; i++) {
      const ph = Math.max(2, peaks[i] * h * 0.86);
      const x = i * slot + (slot - bw) / 2;
      let alpha = 1;
      if (hasSel) {
        // 有选区时只高亮选区内的波形；选区内已播放部分用实色，未播放部分用浅色
        const ratio = (i + 0.5) / n;
        if (ratio < selStartRatio || ratio > selEndRatio) {
          g.fillStyle = state.colors.wave;
        } else {
          g.fillStyle = state.colors.accent;
          if (x + bw / 2 > playedX) alpha = 0.35;
        }
      } else {
        g.fillStyle = x + bw / 2 <= playedX ? state.colors.accent : state.colors.wave;
      }
      g.save();
      g.globalAlpha = alpha;
      roundRect(x, mid - ph / 2, bw, ph, bw / 2);
      g.fill();
      g.restore();
    }

    if (sel && duration > 0) {
      g.strokeStyle = state.colors.accent;
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(selX1 + 0.5, 0);
      g.lineTo(selX1 + 0.5, h);
      g.moveTo(selX2 - 0.5, 0);
      g.lineTo(selX2 - 0.5, h);
      g.stroke();
    }

    // 有选区时用一根细线指示当前播放位置（只画在选区内）
    if (hasSel && progress > 0) {
      const px = progress * w;
      if (px > selX1 && px < selX2) {
        g.save();
        g.strokeStyle = state.colors.accent;
        g.lineWidth = 2.5;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(px, 2);
        g.lineTo(px, h - 2);
        g.stroke();
        g.restore();
      }
    }
  }

  function computePeaks(buffer) {
    const data = buffer.getChannelData(0);
    const n = 320;
    const block = Math.max(1, Math.floor(data.length / n));
    const peaks = new Float32Array(n);
    let max = 0;
    for (let i = 0; i < n; i++) {
      const start = i * block;
      const end = Math.min(data.length, start + block);
      let sum = 0;
      for (let j = start; j < end; j++) {
        const v = data[j];
        sum += v * v;
      }
      const rms = Math.sqrt(sum / Math.max(1, end - start));
      peaks[i] = rms;
      if (rms > max) max = rms;
    }
    if (max <= 0) {
      peaks.fill(0.06);
      return peaks;
    }
    for (let i = 0; i < n; i++) {
      peaks[i] = Math.max(0.04, Math.pow(Math.min(1, peaks[i] / max), 0.65));
    }
    return peaks;
  }

  async function getAudioContext() {
    if (!state.audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      state.audioCtx = new Ctx();
    }
    if (state.audioCtx.state === 'suspended') {
      try {
        await state.audioCtx.resume();
      } catch {
        // 忽略恢复失败
      }
    }
    return state.audioCtx;
  }

  async function loadPeaks(url) {
    if (!url) return;
    if (state.peaksCache.has(url)) {
      if (state.peaksUrl !== url) return;
      state.peaks = state.peaksCache.get(url);
      els.waveHint.hidden = true;
      drawWave(currentProgress());
      return;
    }
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const buf = await res.arrayBuffer();
      const ac = await getAudioContext();
      const decoded = await ac.decodeAudioData(buf);
      const peaks = computePeaks(decoded);
      state.peaksCache.set(url, peaks);
      if (state.peaksUrl !== url) return;
      state.peaks = peaks;
      els.waveHint.hidden = true;
      fitCanvas();
      drawWave(currentProgress());
    } catch {
      if (state.peaksUrl !== url) return;
      state.peaks = null;
      els.waveHint.hidden = false;
      els.waveHint.textContent = '无法解析波形（仍可播放）';
    }
  }

  function seekTo(clientX) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width) return;
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    const d = currentDuration();
    if (!d) return;
    els.audio.currentTime = ratio * d;
    updateTime();
    drawWave(ratio);
  }

  // ---------- 音量 / 速度 / 循环 ----------
  function updateVolumeUI() {
    els.volume.value = String(state.settings.volume);
    els.volume.style.background = `linear-gradient(to right, var(--accent) ${Math.round(
      state.settings.volume * 100,
    )}%, var(--surface-2) ${Math.round(state.settings.volume * 100)}%)`;
    els.btnMute.innerHTML = `<svg viewBox="0 0 24 24" class="ic">${
      state.settings.muted || state.settings.volume === 0 ? ICON_MUTE : ICON_VOLUME
    }</svg>`;
    els.btnMute.title = state.settings.muted ? '取消静音' : '静音';
  }

  function updateSpeedUI() {
    const s = state.settings.speed;
    els.btnSpeed.textContent = `${s}×`;
    els.btnSpeed.style.color = s === 1 ? '' : 'var(--accent-ink)';
    els.btnSpeed.style.background = s === 1 ? '' : 'var(--accent-soft)';
  }

  function updateLoopUI() {
    els.btnLoopOne.classList.toggle('active', state.settings.loopOne);
    els.btnLoopList.classList.toggle('active', state.settings.loopList);
  }

  function toggleMute() {
    state.settings.muted = !state.settings.muted;
    els.audio.muted = state.settings.muted;
    saveSettings();
    updateVolumeUI();
  }

  function onVolumeInput() {
    const v = Number(els.volume.value);
    state.settings.volume = v;
    if (v > 0 && state.settings.muted) state.settings.muted = false;
    els.audio.volume = v;
    els.audio.muted = state.settings.muted;
    saveSettings();
    updateVolumeUI();
  }

  function cycleSpeed() {
    const idx = SPEEDS.indexOf(state.settings.speed);
    const next = SPEEDS[(idx + 1) % SPEEDS.length];
    state.settings.speed = next;
    els.audio.playbackRate = next;
    saveSettings();
    updateSpeedUI();
    toast(`播放速度 ${next}×`);
  }

  // ---------- 音频事件 ----------
  function bindAudio() {
    const audio = els.audio;
    audio.addEventListener('play', () => {
      setPlayState(true);
      startTick();
    });
    audio.addEventListener('pause', () => {
      setPlayState(false);
      cancelAnimationFrame(state.raf);
      updateTime();
      drawWave(currentProgress());
    });
    audio.addEventListener('loadedmetadata', () => {
      updateTime();
      drawWave(currentProgress());
    });
    audio.addEventListener('timeupdate', () => {
      updateTime();
      if (els.audio.paused) drawWave(currentProgress());
    });
    audio.addEventListener('ended', () => {
      const sel = state.selection;
      if (sel && sel.end - sel.start >= 0.1) {
        els.audio.currentTime = sel.start;
        play();
        return;
      }
      if (state.settings.loopOne) {
        els.audio.currentTime = 0;
        play();
        return;
      }
      const lines = state.meta ? state.meta.lines : [];
      if (state.trackIndex >= 0 && state.trackIndex < lines.length - 1) {
        selectTrack(state.trackIndex + 1, { autoplay: true });
      } else if (state.settings.loopList && lines.length) {
        selectTrack(0, { autoplay: true });
      } else {
        setPlayState(false);
        drawWave(1);
      }
    });
    audio.addEventListener('error', () => {
      if (state.trackIndex >= 0) toast('音频文件缺失或无法播放');
    });
  }

  // ---------- 事件绑定 ----------
  function bindEvents() {
    els.charSearch.addEventListener('input', () => {
      state.charFilter = els.charSearch.value;
      renderChars();
    });

    els.fileSearch.addEventListener('input', () => {
      state.fileFilter = els.fileSearch.value;
      renderFiles();
    });

    els.btnPlay.addEventListener('click', togglePlay);
    els.btnPrev.addEventListener('click', () => go(-1));
    els.btnNext.addEventListener('click', () => go(1));
    els.btnMute.addEventListener('click', toggleMute);
    els.volume.addEventListener('input', onVolumeInput);
    els.btnSpeed.addEventListener('click', cycleSpeed);

    els.btnLoopOne.addEventListener('click', () => {
      state.settings.loopOne = !state.settings.loopOne;
      saveSettings();
      updateLoopUI();
    });
    els.btnLoopList.addEventListener('click', () => {
      state.settings.loopList = !state.settings.loopList;
      saveSettings();
      updateLoopUI();
    });

    els.btnCopy.addEventListener('click', async () => {
      const line = state.meta && state.meta.lines[state.trackIndex];
      if (!line) return;
      const text = line.text || line.title || '';
      try {
        await navigator.clipboard.writeText(text);
        toast('台词已复制');
      } catch {
        toast('复制失败');
      }
    });

    els.btnTheme.addEventListener('click', cycleTheme);

    els.btnRoot.addEventListener('click', async () => {
      if (!window.voiceApp || !window.voiceApp.chooseRoot) {
        toast('请通过桌面应用切换目录');
        return;
      }
      const dir = await window.voiceApp.chooseRoot();
      if (!dir) return;
      state.char = null;
      state.meta = null;
      state.trackIndex = -1;
      resetPlayer();
      await loadManifest();
      toast('已切换语音目录');
    });

    if (window.voiceApp && window.voiceApp.minimize) {
      els.winMin.addEventListener('click', () => window.voiceApp.minimize());
      els.winMax.addEventListener('click', async () => {
        const maximized = await window.voiceApp.toggleMaximize();
        setMaximizedIcon(!!maximized);
      });
      els.winClose.addEventListener('click', () => window.voiceApp.closeWindow());
      window.voiceApp.isMaximized().then((v) => setMaximizedIcon(!!v));
      window.voiceApp.onWindowState((maximized) => setMaximizedIcon(!!maximized));
    }

    els.btnNotice.addEventListener('click', (e) => {
      e.stopPropagation();
      const open = els.noticeWrap.classList.toggle('open');
      els.btnNotice.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    document.addEventListener('click', (e) => {
      if (!els.noticeWrap.contains(e.target)) {
        els.noticeWrap.classList.remove('open');
        els.btnNotice.setAttribute('aria-expanded', 'false');
      }
    });

    canvas.addEventListener('pointerdown', (e) => {
      if (state.trackIndex < 0) return;
      const rect = canvas.getBoundingClientRect();
      if (!rect.width) return;
      state.dragging = true;
      state.pointerStart = { x: e.clientX, ratio: ratioFromX(e.clientX), moved: false };
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        // 忽略无法捕获指针的情况
      }
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!state.dragging || !state.pointerStart) {
        const sel = state.selection;
        if (sel && sel.end - sel.start >= 0.1) {
          const d = currentDuration();
          const t = d ? ratioFromX(e.clientX) * d : 0;
          canvas.style.cursor = d && t >= sel.start && t <= sel.end ? 'pointer' : 'not-allowed';
        } else {
          canvas.style.cursor = 'pointer';
        }
        return;
      }
      if (!state.pointerStart.moved && Math.abs(e.clientX - state.pointerStart.x) < 3) return;
      state.pointerStart.moved = true;
      const d = currentDuration();
      if (!d) return;
      const ratio = ratioFromX(e.clientX);
      state.selection = {
        start: Math.min(state.pointerStart.ratio, ratio) * d,
        end: Math.max(state.pointerStart.ratio, ratio) * d,
      };
      updateSelectionUI();
      drawWave(currentProgress());
    });
    canvas.addEventListener('pointerup', (e) => {
      if (!state.dragging || !state.pointerStart) return;
      const start = state.pointerStart;
      state.dragging = false;
      state.pointerStart = null;
      if (start.moved) {
        if (!state.selection || state.selection.end - state.selection.start < 0.1) {
          state.selection = null;
        }
        updateSelectionUI();
        if (state.selection && !els.audio.paused) {
          const sel = state.selection;
          if (els.audio.currentTime < sel.start || els.audio.currentTime >= sel.end) {
            els.audio.currentTime = sel.start;
          }
        }
        drawWave(currentProgress());
      } else {
        const sel = state.selection;
        if (sel && sel.end - sel.start >= 0.1) {
          const duration = currentDuration();
          const t = duration ? ratioFromX(e.clientX) * duration : 0;
          if (duration && t >= sel.start && t <= sel.end) seekTo(e.clientX);
        } else {
          seekTo(e.clientX);
        }
      }
    });
    canvas.addEventListener('dblclick', () => {
      if (!state.selection) return;
      clearSelection();
      toast('已取消选区');
    });
    canvas.addEventListener('pointercancel', () => {
      state.dragging = false;
      state.pointerStart = null;
    });

    els.btnSelClear.addEventListener('click', clearSelection);
    els.btnSelExport.addEventListener('click', openExportModal);

    els.btnExportClose.addEventListener('click', closeExportModal);
    els.btnExportCancel.addEventListener('click', closeExportModal);
    els.exportModal.addEventListener('click', (e) => {
      if (e.target === els.exportModal) closeExportModal();
    });
    els.formatGroup.addEventListener('click', (e) => {
      const btn = e.target.closest('.seg-item');
      if (!btn || !btn.dataset.format) return;
      state.settings.exportFormat = btn.dataset.format;
      saveSettings();
      renderFormatUI();
    });
    els.bitrateGroup.addEventListener('click', (e) => {
      const btn = e.target.closest('.seg-item');
      if (!btn || !btn.dataset.kbps) return;
      state.settings.exportKbps = Number(btn.dataset.kbps);
      saveSettings();
      renderFormatUI();
    });
    els.btnExportConfirm.addEventListener('click', doExport);

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        els.noticeWrap.classList.remove('open');
        els.btnNotice.setAttribute('aria-expanded', 'false');
      }
      if (e.key === 'Escape' && !els.exportModal.hidden) {
        e.preventDefault();
        closeExportModal();
        return;
      }
      if (e.code !== 'Space') return;
      const tag = (e.target && e.target.tagName) || '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'BUTTON') return;
      e.preventDefault();
      togglePlay();
    });

    window.addEventListener('resize', fitCanvas);
  }

  // ---------- 启动 ----------
  function init() {
    loadSettings();
    applyTheme();
    bindEvents();
    bindAudio();
    updateVolumeUI();
    updateSpeedUI();
    updateLoopUI();
    els.audio.volume = state.settings.volume;
    els.audio.muted = state.settings.muted;
    els.audio.playbackRate = state.settings.speed;
    fitCanvas();
    loadManifest();
  }

  init();
})();
