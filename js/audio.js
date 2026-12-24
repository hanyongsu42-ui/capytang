/* 소리는 모두 WebAudio로 즉석에서 만든다. 음원 파일이 없어 용량도, 저작권 문제도 없다 */
(function (g) {
  'use strict';
  var ctx = null, out = null, wave = null, on = { sfx: true, wave: false }, held = false;

  function ready() {
    if (!ctx) {
      var AC = g.AudioContext || g.webkitAudioContext;
      if (!AC) return false;
      try { ctx = new AC(); } catch (e) { return false; }
      out = ctx.createGain(); out.gain.value = 0.55; out.connect(ctx.destination);
    }
    if (ctx.state === 'suspended' && !held) ctx.resume().catch(function () {});
    return true;
  }

  function tone(f0, f1, t, dur, vol, type) {
    var o = ctx.createOscillator(), v = ctx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur * 0.8);
    v.gain.setValueAtTime(0.0001, t); v.gain.exponentialRampToValueAtTime(vol, t + 0.008); v.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(v); v.connect(out); o.start(t); o.stop(t + dur + 0.02);
  }

  function noise(sec) {
    var b = ctx.createBuffer(1, ctx.sampleRate * sec, ctx.sampleRate), d = b.getChannelData(0), last = 0;
    for (var i = 0; i < d.length; i++) { last = (last + 0.03 * (Math.random() * 2 - 1)) / 1.03; d[i] = last * 3; }
    var s = ctx.createBufferSource(); s.buffer = b; return s;
  }

  function splash(t, vol) {
    var s = noise(0.3), f = ctx.createBiquadFilter(), v = ctx.createGain();
    f.type = 'bandpass'; f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(320, t + 0.25); f.Q.value = 0.8;
    v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
    s.connect(f); f.connect(v); v.connect(out); s.start(t);
  }

  var SCALE = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568, 1760, 2093, 2349, 2637];
  var play = {
    mark: function (t) { tone(720, 980, t, 0.05, 0.10); },
    unmark: function (t) { tone(620, 460, t, 0.05, 0.08); },
    enter: function (t, k) { splash(t, 0.9); tone(330, 190, t, 0.16, 0.22); tone(SCALE[k % SCALE.length], SCALE[k % SCALE.length], t + 0.07, 0.35, 0.13); },
    wrong: function (t) { tone(240, 110, t, 0.22, 0.28, 'triangle'); splash(t + 0.02, 0.6); },
    tap: function (t) { tone(1250, 640, t, 0.045, 0.16, 'triangle'); },          // 나무 바가지 두드리는 소리
    hint: function (t) { tone(784, 784, t, 0.25, 0.12); tone(1175, 1175, t + 0.09, 0.35, 0.10); },
    note: function (t, k) { tone(SCALE[k % SCALE.length], SCALE[k % SCALE.length], t, 0.5, 0.16); tone(SCALE[k % SCALE.length] / 2, SCALE[k % SCALE.length] / 2, t, 0.5, 0.07); },
    win: function (t) { [523, 659, 784, 1047].forEach(function (f, i) { tone(f, f, t + i * 0.09, 0.8, 0.13); }); },
    lose: function (t) { tone(392, 370, t, 0.3, 0.16, 'triangle'); tone(294, 262, t + 0.22, 0.5, 0.16, 'triangle'); }
  };

  function sfx(name, k) { if (on.sfx && !held && ready()) play[name](ctx.currentTime + 0.001, k || 0); }

  // 욕탕 물소리: 걸러낸 잡음을 느리게 출렁이게 한다
  function setWave(want) {
    on.wave = want;
    if (want && !held && ready()) {
      if (wave) return;
      var s = noise(6), f = ctx.createBiquadFilter(), v = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
      s.loop = true; f.type = 'lowpass'; f.frequency.value = 620; v.gain.value = 0.22; lfo.frequency.value = 0.13; lg.gain.value = 0.1;
      lfo.connect(lg); lg.connect(v.gain); s.connect(f); f.connect(v); v.connect(out); s.start(); lfo.start();
      wave = { stop: function () { s.stop(); lfo.stop(); v.disconnect(); } };
    } else if (!want && wave) { wave.stop(); wave = null; }
  }

  g.Sound = {
    sfx: sfx, setWave: setWave, setSfx: function (v) { on.sfx = v; },
    unlock: function () { if (on.sfx || on.wave) ready(); if (on.wave) setWave(true); },
    hold: function (v) { held = v; if (ctx) (v ? ctx.suspend() : ctx.resume()).catch(function () {}); if (!v && on.wave) setWave(true); }
  };
})(self);
