/* wave-generator-v2 · CAD split-curtain scan, realistic ocean canvas & UI */
(() => {
  'use strict';

  const root = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced) root.classList.add('is-static');

  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const sm = (a, b, v) => {
    const t = clamp((v - a) / (b - a));
    return t * t * (3 - 2 * t);
  };
  const lerp = (a, b, t) => a + (b - a) * t;

  /* ---------- Header (always pinned, never hides) ---------- */
  const header = document.querySelector('.site-header');
  const onHeader = () => {
    if (!header) return;
    header.classList.toggle('is-scrolled', scrollY > 16);
  };

  /* ---------- Mobile Drawer ---------- */
  const menuBtn = document.querySelector('.menu-toggle');
  const drawer = document.querySelector('.mobile-drawer');
  const setDrawer = (open) => {
    if (!drawer || !menuBtn) return;
    drawer.classList.toggle('open', open);
    menuBtn.setAttribute('aria-expanded', String(open));
    menuBtn.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
    document.body.style.overflow = open ? 'hidden' : '';
  };
  if (menuBtn && drawer) {
    menuBtn.addEventListener('click', () => setDrawer(menuBtn.getAttribute('aria-expanded') !== 'true'));
    drawer.addEventListener('click', (e) => {
      if (e.target.closest('a')) setDrawer(false);
    });
    addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && drawer.classList.contains('open')) {
        setDrawer(false);
        menuBtn.focus();
      }
    });
  }

  /* ---------- Reliable Scroll Reveal ---------- */
  const reveals = [...document.querySelectorAll('.reveal')];
  const checkReveals = () => {
    const limit = innerHeight + 120;
    reveals.forEach((el) => {
      if (!el.classList.contains('is-visible') && el.getBoundingClientRect().top <= limit) {
        el.classList.add('is-visible');
      }
    });
  };
  if (reduced || !('IntersectionObserver' in window)) {
    reveals.forEach((el) => el.classList.add('is-visible'));
  } else {
    const io = new IntersectionObserver(
      (es) => {
        es.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add('is-visible');
            io.unobserve(e.target);
          }
        });
      },
      { threshold: 0, rootMargin: '0px 0px 140px 0px' }
    );
    reveals.forEach((el) => io.observe(el));
  }

  /* ---------- Split-Index Chapter Preview ---------- */
  const previewRows = [...document.querySelectorAll('[data-preview]')];
  const previewImgs = [...document.querySelectorAll('.index-media img')];
  const previewCaption = document.getElementById('preview-caption');
  const previewLink = document.getElementById('preview-link');
  const CAPTIONS = [
    ['01 · Линейка береговых модулей на волноломе (концепт)', './technology.html'],
    ['02 · Студийный концепт генератора и привода', './architecture.html'],
    ['03 · CAD-разрез узлов берегового модуля', './simulation.html'],
    ['04 · Береговой пилот на существующей пристани (концепт)', './economics.html']
  ];
  if (previewRows.length && previewImgs.length) {
    const setPreview = (idx) => {
      previewRows.forEach((r, i) => r.classList.toggle('is-active', i === idx));
      previewImgs.forEach((img, i) => img.classList.toggle('is-active', i === idx));
      if (previewCaption && CAPTIONS[idx]) previewCaption.textContent = CAPTIONS[idx][0];
      if (previewLink && CAPTIONS[idx]) previewLink.setAttribute('href', CAPTIONS[idx][1]);
    };
    previewRows.forEach((row) => {
      const idx = Number(row.dataset.preview);
      row.addEventListener('mouseenter', () => setPreview(idx));
      row.addEventListener('focus', () => setPreview(idx));
    });
  }

  /* ---------- Signature Scene: CAD Split-Curtain + 3D-Lit WebGL Ocean ---------- */
  const scene = document.querySelector('.scene');
  const stage = scene && scene.querySelector('.stage');
  const cam = scene && scene.querySelector('.cam');
  const glCanvas = document.getElementById('ocean-gl');

  let renderScene = () => {};
  if (scene && stage && cam) {
    const heroCopy = scene.querySelector('.hero-copy');
    const chs = [...scene.querySelectorAll('.ch')];
    const pins = [...scene.querySelectorAll('.pin')];
    const tabs = [...scene.querySelectorAll('.dock-tab')];
    const cadToggle = document.getElementById('cad-toggle');
    const stormToggle = document.getElementById('storm-toggle');

    // WebGL perspective ocean shader (true normal-mapped 3D waves, zero scrolling strip)
    let gl = null;
    let uRes = null;
    let uTime = null;
    let uStorm = null;
    if (glCanvas) {
      gl = glCanvas.getContext('webgl', { alpha: true, antialias: false, premultipliedAlpha: true });
      if (gl) {
        const vsSrc = `
          attribute vec2 aPos;
          void main(){ gl_Position = vec4(aPos, 0.0, 1.0); }
        `;
        const fsSrc = `
          precision highp float;
          uniform vec2 uRes;
          uniform float uTime;
          uniform float uStorm;

          // Multi-directional Gerstner-inspired organic ocean heightfield
          float waveHeight(vec2 p, float t, float storm) {
            float h = 0.0;
            float amp = 0.36 + storm * 0.24;
            float spd = 0.9 + storm * 0.65;
            mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
            vec2 q = p * 1.45;
            for (int i = 0; i < 6; i++) {
              float fi = float(i);
              float freq = 1.15 + fi * 0.62;
              float phase = t * spd * (0.8 + fi * 0.24);
              float w = sin(q.x * freq + phase + sin(q.y * freq * 0.65 - phase * 0.45));
              float crest = pow(0.5 + 0.5 * w, 1.95);
              h += crest * amp;
              q = rot * q * 1.52 + vec2(2.1, -1.4);
              amp *= 0.50;
            }
            return h;
          }

          void main() {
            vec2 uv = gl_FragCoord.xy / uRes;
            // Map screen Y to perspective 3D ocean plane (horizon at top, close at bottom)
            float v = clamp(1.0 - uv.y, 0.02, 1.0);
            float z = 1.65 / (v + 0.14);
            float x = (uv.x - 0.5) * (uRes.x / max(uRes.y, 1.0)) * z * 1.15;
            vec2 wp = vec2(x, z);

            float eps = 0.045 + z * 0.008;
            float h0 = waveHeight(wp, uTime, uStorm);
            float hx = waveHeight(wp + vec2(eps, 0.0), uTime, uStorm);
            float hz = waveHeight(wp + vec2(0.0, eps), uTime, uStorm);
            vec3 N = normalize(vec3((h0 - hx) / eps * (0.45 + uStorm * 0.28), 1.0, (h0 - hz) / eps * (0.45 + uStorm * 0.28)));

            // View vector & Nordic studio overhead/rim light
            vec3 V = normalize(vec3(-x * 0.06, 0.42, 1.0));
            vec3 L = normalize(vec3(0.32, 0.62, 0.72));
            vec3 H = normalize(L + V);

            float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.4);
            float diff = max(dot(N, L), 0.0);
            float spec = pow(max(dot(N, H), 0.0), 88.0) * (0.85 + uStorm * 0.35);
            float broadSpec = pow(max(dot(N, H), 0.0), 18.0) * 0.22;

            // Deep abyssal sea palette matching #060c12 + subtle glacial-cyan reflection
            vec3 deepSea = vec3(0.024, 0.047, 0.071);
            vec3 midSea  = vec3(0.052, 0.145, 0.188);
            vec3 skyRefl = vec3(0.13, 0.38, 0.43);
            vec3 glint   = vec3(0.72, 0.94, 0.96);

            vec3 col = mix(deepSea, midSea, clamp(diff * 0.78 + h0 * 0.36, 0.0, 1.0));
            col = mix(col, skyRefl, fresnel * 0.62);
            col += glint * (spec + broadSpec * fresnel);

            // Fine crisp specular foam highlights only on sharp crests (never smeared)
            float foam = smoothstep(0.72 - uStorm * 0.08, 0.92 - uStorm * 0.05, h0) * (0.08 + uStorm * 0.16);
            col = mix(col, vec3(0.68, 0.86, 0.90), foam * smoothstep(10.0, 2.2, z));

            // Atmospheric horizon fog into #060c12
            float fog = smoothstep(11.5, 2.2, z);
            col = mix(deepSea, col, fog);

            float alpha = smoothstep(0.0, 0.28, v) * (0.88 + fresnel * 0.12);
            gl_FragColor = vec4(col * alpha, alpha);
          }
        `;
        const compile = (type, src) => {
          const sh = gl.createShader(type);
          gl.shaderSource(sh, src);
          gl.compileShader(sh);
          return sh;
        };
        const prog = gl.createProgram();
        gl.attachShader(prog, compile(gl.VERTEX_SHADER, vsSrc));
        gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, fsSrc));
        gl.linkProgram(prog);
        gl.useProgram(prog);

        const buf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
        const loc = gl.getAttribLocation(prog, 'aPos');
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

        uRes = gl.getUniformLocation(prog, 'uRes');
        uTime = gl.getUniformLocation(prog, 'uTime');
        uStorm = gl.getUniformLocation(prog, 'uStorm');
      }
    }

    const IMG_RATIO = 768 / 1376;
    const S = 0.16;
    const L = 0.168;

    const F = {
      d: {
        hero: [0.54, 0.5, 0.67, 0.51, 0.96],
        full: [0.54, 0.5, 0.66, 0.5, 1.0],
        ch: [
          [0.48, 0.78, 0.69, 0.55, 1.18],
          [0.5, 0.75, 0.71, 0.54, 1.28],
          [0.52, 0.49, 0.71, 0.49, 1.32],
          [0.51, 0.24, 0.71, 0.44, 1.30],
          [0.57, 0.53, 0.71, 0.5, 1.24]
        ]
      },
      m: {
        hero: [0.52, 0.52, 0.5, 0.71, 0.78],
        full: [0.52, 0.5, 0.5, 0.4, 0.88],
        ch: [
          [0.49, 0.76, 0.5, 0.35, 1.12],
          [0.5, 0.74, 0.5, 0.34, 1.22],
          [0.52, 0.49, 0.5, 0.34, 1.25],
          [0.51, 0.24, 0.5, 0.34, 1.22],
          [0.56, 0.53, 0.5, 0.34, 1.18]
        ]
      }
    };

    let vw = 0;
    let vh = 0;
    let B = 0;
    let H = 0;
    let mob = false;
    let pointerX = null;
    let scanPct = 58;
    let cadForced = false;
    let stormForced = false;
    let active = -1;
    let time = 0;
    let stormSmooth = 0;

    const size = () => {
      vw = stage.clientWidth;
      vh = stage.clientHeight;
      mob = vw < 761;
      B = mob ? vw * 1.72 : Math.max(vw, vh / IMG_RATIO) * 0.9;
      H = B * IMG_RATIO;
      cam.style.width = B + 'px';
      cam.style.height = H + 'px';
      if (glCanvas && gl) {
        const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
        const w = Math.max(1, Math.round(glCanvas.clientWidth * dpr));
        const h = Math.max(1, Math.round(glCanvas.clientHeight * dpr));
        glCanvas.width = w;
        glCanvas.height = h;
        gl.viewport(0, 0, w, h);
      }
    };

    const mixF = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));

    const frameAt = (p) => {
      const f = mob ? F.m : F.d;
      if (p < 0.05) return f.hero;
      if (p < S) return mixF(f.hero, f.full, sm(0.05, S, p));
      const idx = clamp(Math.floor((p - S) / L), 0, 4);
      const local = (p - S - idx * L) / L;
      const prev = idx === 0 ? f.full : f.ch[idx - 1];
      return mixF(prev, f.ch[idx], sm(0, 0.34, local));
    };

    const drawOceanGL = (intensity, stormAmount) => {
      if (!gl || !glCanvas) return;
      stage.style.setProperty('--ocean-op', intensity.toFixed(3));
      gl.uniform2f(uRes, glCanvas.width, glCanvas.height);
      gl.uniform1f(uTime, time);
      gl.uniform1f(uStorm, stormAmount);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };

    renderScene = (dt = 0) => {
      if (reduced) return;
      time += dt;
      const r = scene.getBoundingClientRect();
      const len = Math.max(1, scene.offsetHeight - vh);
      const d = clamp(-r.top / len);

      const [px, py, sx, sy, z] = frameAt(d);
      const tx = sx * vw - px * B * z;
      const ty = sy * vh - py * H * z;
      cam.style.transform = `translate3d(${tx.toFixed(1)}px,${ty.toFixed(1)}px,0) scale(${z.toFixed(4)})`;

      let targetScan;
      if (cadForced) {
        targetScan = 0;
      } else if (d < 0.06) {
        if (pointerX !== null && !mob) {
          targetScan = clamp(((pointerX - tx) / z / B) * 100, 14, 86);
        } else {
          targetScan = 56 + Math.sin(time * 0.55) * 12;
        }
      } else {
        targetScan = lerp(58, 0, sm(0.06, 0.16, d));
      }
      scanPct = lerp(scanPct, targetScan, 0.11);

      cam.style.setProperty('--scan', scanPct.toFixed(2) + '%');
      cam.style.setProperty('--inv', (1 / z).toFixed(4));
      cam.style.setProperty('--scan-ui', (1 - sm(0.14, 0.18, d)).toFixed(3));

      const pinsVis = sm(0.14, 0.19, d);
      cam.style.setProperty('--pins', pinsVis.toFixed(3));

      const heroVis = 1 - sm(0.015, 0.08, d);
      stage.style.setProperty('--hero', heroVis.toFixed(3));
      if (heroCopy) heroCopy.classList.toggle('is-off', heroVis < 0.2);

      let cur = -1;
      chs.forEach((ch, i) => {
        const s = S + i * L;
        const local = (d - s) / L;
        const fadeIn = sm(0.16, 0.36, local);
        const fadeOut = i === 4 ? 1 : 1 - sm(0.84, 1.0, local);
        const o = fadeIn * fadeOut;
        ch.style.setProperty('--o', o.toFixed(3));
        ch.style.setProperty('--y', ((1 - fadeIn) * 24 - (1 - fadeOut) * 24).toFixed(1) + 'px');
        ch.classList.toggle('is-on', o > 0.45);
        if (local >= 0 && local < 1) cur = i;
      });

      if (cur !== active) {
        active = cur;
        pins.forEach((p, i) => p.classList.toggle('is-active', i === cur));
        tabs.forEach((t, i) => t.classList.toggle('is-active', i === (cur < 0 ? 0 : cur)));
      }

      const stormTarget = stormForced ? 1 : sm(S + 4 * L - 0.03, S + 4 * L + 0.05, d);
      stormSmooth = lerp(stormSmooth, stormTarget, 0.06);
      const oceanIntensity = Math.max(
        0.78 * heroVis,
        0.94 * sm(0.12, 0.2, d) * (1 - sm(S + 2 * L, S + 2.4 * L, d)),
        0.96 * stormSmooth
      );
      drawOceanGL(clamp(oceanIntensity, 0.45, 0.96), stormSmooth);
    };

    const goTo = (i) => {
      if (reduced) {
        chs[i] && chs[i].scrollIntoView({ block: 'start' });
        return;
      }
      const len = scene.offsetHeight - innerHeight;
      const y = scene.offsetTop + (S + i * L + L * 0.52) * len;
      scrollTo({ top: y, behavior: 'smooth' });
    };

    scene.querySelectorAll('[data-go]').forEach((b) =>
      b.addEventListener('click', (e) => {
        e.preventDefault();
        goTo(Number(b.dataset.go));
      })
    );
    document.querySelectorAll('a[href="#cycle"]').forEach((a) =>
      a.addEventListener('click', (e) => {
        e.preventDefault();
        goTo(0);
      })
    );

    if (cadToggle) {
      cadToggle.addEventListener('click', () => {
        cadForced = !cadForced;
        cadToggle.setAttribute('aria-pressed', String(cadForced));
        cadToggle.textContent = cadForced ? 'CAD: вкл.' : 'CAD-разрез';
      });
    }

    if (stormToggle) {
      stormToggle.addEventListener('click', () => {
        stormForced = !stormForced;
        stormToggle.setAttribute('aria-pressed', String(stormForced));
        stormToggle.textContent = stormForced ? 'Шторм: вкл.' : 'Шторм';
      });
    }

    stage.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'mouse') pointerX = e.clientX;
    });
    stage.addEventListener('pointerleave', () => {
      pointerX = null;
    });

    addEventListener('resize', size);
    size();
  }

  /* ---------- Main Loop ---------- */
  let last = performance.now();
  const loop = (now) => {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    renderScene(dt);
    requestAnimationFrame(loop);
  };

  const onScroll = () => {
    onHeader();
    checkReveals();
  };
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);
  onScroll();
  if (scene && !reduced) requestAnimationFrame(loop);
})();
