// 音频片段编码：WAV（16bit PCM）与 MP3（lamejs），浏览器与 Node 均可加载
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.WuWaCodec = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function writeString(view, offset, text) {
    for (let i = 0; i < text.length; i++) {
      view.setUint8(offset + i, text.charCodeAt(i));
    }
  }

  function floatTo16(input) {
    const out = new Int16Array(input.length);
    for (let i = 0; i < input.length; i++) {
      const s = Math.max(-1, Math.min(1, input[i]));
      out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
    }
    return out;
  }

  function encodeWav(channels, sampleRate) {
    const numCh = channels.length;
    const len = channels[0].length;
    const blockAlign = numCh * 2;
    const dataSize = len * blockAlign;
    const buffer = new ArrayBuffer(44 + dataSize);
    const view = new DataView(buffer);
    writeString(view, 0, 'RIFF');
    view.setUint32(4, 36 + dataSize, true);
    writeString(view, 8, 'WAVE');
    writeString(view, 12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, numCh, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * blockAlign, true);
    view.setUint16(32, blockAlign, true);
    view.setUint16(34, 16, true);
    writeString(view, 36, 'data');
    view.setUint32(40, dataSize, true);

    let offset = 44;
    for (let i = 0; i < len; i++) {
      for (let ch = 0; ch < numCh; ch++) {
        const s = Math.max(-1, Math.min(1, channels[ch][i]));
        view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
        offset += 2;
      }
    }
    return new Uint8Array(buffer);
  }

  function getLame() {
    if (typeof lamejs !== 'undefined') return lamejs;
    if (typeof require === 'function') return require('./vendor/lamejs.js');
    throw new Error('MP3 编码器未加载');
  }

  function encodeMp3(channels, sampleRate, kbps) {
    const lame = getLame();
    const numCh = Math.min(2, channels.length);
    const encoder = new lame.Mp3Encoder(numCh, sampleRate, kbps || 192);
    const left = floatTo16(channels[0]);
    const right = numCh > 1 ? floatTo16(channels[1]) : null;
    const block = 1152;
    const chunks = [];

    for (let i = 0; i < left.length; i += block) {
      const l = left.subarray(i, i + block);
      const chunk =
        numCh > 1 ? encoder.encodeBuffer(l, right.subarray(i, i + block)) : encoder.encodeBuffer(l);
      if (chunk.length) chunks.push(new Uint8Array(chunk));
    }
    const tail = encoder.flush();
    if (tail.length) chunks.push(new Uint8Array(tail));

    let total = 0;
    for (const c of chunks) total += c.length;
    const result = new Uint8Array(total);
    let offset = 0;
    for (const c of chunks) {
      result.set(c, offset);
      offset += c.length;
    }
    return result;
  }

  return { encodeWav, encodeMp3 };
});
