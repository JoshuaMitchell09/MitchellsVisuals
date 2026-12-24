/* =========================================================
   ANIMACIÓN SECRETA 🕷️🌊🐐
   Baja una araña de su hilo, la cabra de la portada se la come,
   la pantalla se inunda, el agua se va, la cabra se sacude
   y todo vuelve a la normalidad.
   Se activa:
     - desde Perfil → Ajustes → "Animación secreta" (abre /?secreto=cabra)
     - tocando 5 veces seguidas el logo de la cabra (arriba a la izquierda)
   ========================================================= */
(() => {
  const $ = (s) => document.querySelector(s);
  const NS = "http://www.w3.org/2000/svg";
  let running = false;
  const rnd = (a, b) => a + Math.random() * (b - a);
  function sfx(name) { try { window.SFX && window.SFX.play(name); } catch (e) {} }

  /* ---------------- ARAÑA (SVG realista, cuelga cabeza abajo) ----------------
     Coordenadas: abdomen arriba (y<0), cabeza abajo (y>0). El hilo sale de (0,-38). */
  const LEGS = [ // [y de unión, ángulo base (der.), dobleces rodilla/tarso, largos fémur/tibia/tarso]
    [27, 62, 22, 14, 24, 27, 17], // pata 1 (delantera)
    [22, 22, 26, 16, 21, 23, 14],
    [16, -20, -24, -16, 20, 22, 14],
    [10, -60, -20, -16, 25, 28, 18], // pata 4 (trasera)
  ];
  function spiderSVG() {
    // pelos del abdomen
    let hairs = "";
    for (let i = 0; i < 90; i++) {
      const a = Math.random() * Math.PI * 2, rr = Math.sqrt(Math.random());
      const x = Math.cos(a) * 17 * rr, y = -14 + Math.sin(a) * 23 * rr;
      const ang = Math.atan2(y + 14, x) + rnd(-0.6, 0.6), l = rnd(1.4, 3.2);
      hairs += `<line x1="${x.toFixed(1)}" y1="${y.toFixed(1)}" x2="${(x + Math.cos(ang) * l).toFixed(1)}" y2="${(y + Math.sin(ang) * l).toFixed(1)}"/>`;
    }
    let legs = "";
    LEGS.forEach(([y, , , , f, t, s], k) => {
      for (const side of [1, -1]) {
        const seg = (L, w0, cls, inner = "") => `
          <line x1="0" y1="0" x2="${L}" y2="0" stroke="#3b281b" stroke-width="${w0}" stroke-linecap="round"/>
          <line x1="1" y1="0" x2="${L - 1}" y2="0" stroke="#120b07" stroke-width="${w0 + 2.6}" stroke-dasharray=".7 1.9" stroke-linecap="round" opacity=".75"/>
          <line x1="${L - 4.5}" y1="0" x2="${L}" y2="0" stroke="#8b6444" stroke-width="${w0 + 0.4}" stroke-linecap="round"/>
          <circle cx="${L}" cy="0" r="${w0 * 0.55}" fill="#24170f"/>
          <g class="${cls}" transform="translate(${L} 0)">${inner}</g>`;
        legs += `<g class="leg" data-k="${k}" data-s="${side}">${seg(f, 3.4, "j1", seg(t, 2.6, "j2", `
          <line x1="0" y1="0" x2="${s}" y2="0" stroke="#3b281b" stroke-width="1.7" stroke-linecap="round"/>
          <line x1="1" y1="0" x2="${s - 1}" y2="0" stroke="#120b07" stroke-width="3.6" stroke-dasharray=".6 1.7" opacity=".6"/>
          <circle cx="${s}" cy="0" r="1" fill="#0d0805"/>`))}</g>`;
      }
    });
    return `<svg viewBox="-80 -62 160 140" width="100%" height="100%" aria-hidden="true" overflow="visible">
      <defs>
        <radialGradient id="sp-abd" cx="40%" cy="38%" r="70%"><stop offset="0" stop-color="#6e4a31"/><stop offset=".45" stop-color="#3a261a"/><stop offset="1" stop-color="#140d08"/></radialGradient>
        <radialGradient id="sp-ceph" cx="45%" cy="40%" r="70%"><stop offset="0" stop-color="#5c3d28"/><stop offset="1" stop-color="#170f0a"/></radialGradient>
        <linearGradient id="sp-leg" x1="0" x2="1"><stop offset="0" stop-color="#2c1d13"/><stop offset=".7" stop-color="#4a3222"/><stop offset="1" stop-color="#2a1b12"/></linearGradient>
        <filter id="sp-fuzz" x="-20%" y="-20%" width="140%" height="140%"><feTurbulence type="fractalNoise" baseFrequency="1.4" numOctaves="2" seed="4"/><feDisplacementMap in="SourceGraphic" scale="2.2"/></filter>
      </defs>
      <g class="sp-legs">${legs}</g>
      <!-- abdomen -->
      <g filter="url(#sp-fuzz)">
        <ellipse cx="0" cy="-14" rx="17" ry="23" fill="url(#sp-abd)"/>
        <path d="M0 -33 L-5 -27 L0 -29 L5 -27 Z M0 -25 L-7 -18 L0 -21 L7 -18 Z M0 -16 L-8 -8 L0 -11 L8 -8 Z M0 -6 L-6 1 L0 -2 L6 1 Z" fill="#a27652" opacity=".55"/>
        <ellipse cx="-11" cy="-16" rx="2.2" ry="5" fill="#9a6e4b" opacity=".35"/><ellipse cx="11" cy="-16" rx="2.2" ry="5" fill="#9a6e4b" opacity=".35"/>
      </g>
      <g stroke="#c9a27a" stroke-width=".55" opacity=".38" stroke-linecap="round">${hairs}</g>
      <ellipse cx="-5" cy="-24" rx="5" ry="8" fill="#fff" opacity=".1"/>
      <path d="M-2 -37 L0 -40 L2 -37 Z" fill="#2a1b12"/>
      <!-- pedicelo + cefalotórax -->
      <ellipse cx="0" cy="8" rx="4" ry="3" fill="#1c120c"/>
      <g filter="url(#sp-fuzz)"><ellipse cx="0" cy="20" rx="13" ry="15" fill="url(#sp-ceph)"/></g>
      <path d="M0 9 L0 30 M-9 17 L0 21 L9 17 M-8 25 L0 23 L8 25" stroke="#0e0906" stroke-width=".8" opacity=".6" fill="none"/>
      <ellipse cx="-3" cy="15" rx="4" ry="5" fill="#fff" opacity=".08"/>
      <!-- palpos y quelíceros -->
      <path class="palp" d="M-6 31 Q-11 37 -8 42" stroke="#2b1c13" stroke-width="2.6" stroke-linecap="round" fill="none"/>
      <path class="palp" d="M6 31 Q11 37 8 42" stroke="#2b1c13" stroke-width="2.6" stroke-linecap="round" fill="none"/>
      <ellipse cx="-3" cy="35.5" rx="2.6" ry="4" fill="#1a110b"/><ellipse cx="3" cy="35.5" rx="2.6" ry="4" fill="#1a110b"/>
      <path d="M-3 39 L-2 41.5 M3 39 L2 41.5" stroke="#000" stroke-width="1" stroke-linecap="round"/>
      <!-- ojos -->
      <g fill="#050302"><circle cx="-3.8" cy="30" r="3"/><circle cx="3.8" cy="30" r="3"/>
        <circle cx="-8.4" cy="27.4" r="1.5"/><circle cx="8.4" cy="27.4" r="1.5"/>
        <circle cx="-5.6" cy="24.6" r="1.3"/><circle cx="5.6" cy="24.6" r="1.3"/>
        <circle cx="-2.2" cy="25.2" r="1.1"/><circle cx="2.2" cy="25.2" r="1.1"/></g>
      <g fill="#fff"><circle cx="-4.6" cy="29" r="1"/><circle cx="3" cy="29" r="1"/><circle cx="-8.8" cy="27" r=".45"/><circle cx="8" cy="27" r=".45"/><circle cx="-5.9" cy="24.2" r=".4"/><circle cx="5.3" cy="24.2" r=".4"/></g>
    </svg>`;
  }

  /* ---------------- AGUA (olas que suben y cubren la pantalla) ---------------- */
  function waterSVG() {
    return `<svg class="flood" width="100%" height="100%" aria-hidden="true">
      <defs>
        <linearGradient id="fl-back" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="0" y2="1000"><stop offset="0" stop-color="#7fd4ff" stop-opacity=".55"/><stop offset="1" stop-color="#0b3d86" stop-opacity=".8"/></linearGradient>
        <linearGradient id="fl-front" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="0" y2="1000"><stop offset="0" stop-color="#9fe2ff" stop-opacity=".5"/><stop offset=".35" stop-color="#2f8fe0" stop-opacity=".55"/><stop offset="1" stop-color="#062a66" stop-opacity=".85"/></linearGradient>
      </defs>
      <path class="fl-b" fill="url(#fl-back)"/>
      <g class="fl-rays" opacity="0"></g>
      <path class="fl-f" fill="url(#fl-front)"/>
      <path class="fl-foam" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-dasharray="30 9 6 9" opacity=".8"/>
    </svg>`;
  }

  async function play() {
    const goat = $(".hero-goat");
    if (running || !goat || !window.gsap) return;
    running = true;
    document.body.classList.remove("menu-open");
    if (scrollY > 40) { scrollTo({ top: 0, behavior: "smooth" }); await new Promise((r) => setTimeout(r, 700)); }
    window.MV_SECRET_RUNNING = true;
    const head = goat.querySelectorAll(".hg-face, .hg-jaw");
    const jaw = goat.querySelector(".hg-jaw");
    const hero = goat.closest("section") || goat.parentElement;
    gsap.set(head, { transformOrigin: "50% 60%" });

    const r = goat.getBoundingClientRect();
    const W = innerWidth, H = innerHeight;
    const mouth = { x: r.left + r.width * 0.5, y: r.top + r.height * 0.8 };

    const stage = document.createElement("div");
    stage.className = "secret-stage";
    stage.innerHTML = `
      <svg width="0" height="0" style="position:absolute"><filter id="mv-wobble"><feTurbulence id="mv-wob-t" type="fractalNoise" baseFrequency="0.012 0.03" numOctaves="2" seed="2"/><feDisplacementMap in="SourceGraphic" scale="14"/></filter></svg>
      <div class="sp-thread"></div>
      <div class="sp">${spiderSVG()}</div>
      <div class="sp-word sw-1">¡ÑAM!</div>
      <div class="bubbles"></div>
      ${waterSVG()}
      <div class="splash"></div>`;
    document.body.appendChild(stage);
    const sp = stage.querySelector(".sp"), th = stage.querySelector(".sp-thread");
    const fl = stage.querySelector(".flood"), pB = fl.querySelector(".fl-b"), pF = fl.querySelector(".fl-f"), pFoam = fl.querySelector(".fl-foam");
    fl.querySelectorAll("linearGradient").forEach((g) => g.setAttribute("y2", H));

    // tamaño de la araña: el hilo se engancha en (0,-38) del dibujo
    const sw = Math.max(130, r.width * 0.4), sh = sw * 140 / 160;
    const hookX = sw * 80 / 160, hookY = sh * (62 - 38) / 140;
    const spy = { y: -sh, x: mouth.x, rot: 0, sc: 1, struggle: 0 };
    gsap.set(sp, { width: sw, height: sh });
    gsap.set(".sw-1", { left: mouth.x, top: mouth.y - r.height * 0.55 });

    // patas: cada pata con 3 articulaciones animadas
    const legEls = [...sp.querySelectorAll(".leg")].map((g) => {
      const k = +g.dataset.k, s = +g.dataset.s, [y, base, b1, b2, f, t] = LEGS[k];
      return { g, j1: g.querySelector(".j1"), j2: g.querySelector(".j2"), f, t, k, s, y, base, b1, b2, ph: (k % 2 === (s > 0 ? 0 : 1) ? 0 : Math.PI) + k * 0.4 };
    });
    const palps = sp.querySelectorAll(".palp");

    // estado del agua
    const water = { lvl: H + 60, amp: 0, chop: 1 };
    let t0 = performance.now(), raf;
    const wob = stage.querySelector("#mv-wob-t");
    const frame = (now) => {
      const t = (now - t0) / 1000;
      // --- araña ---
      const speed = 2.2 + spy.struggle * 9, amp = 7 + spy.struggle * 14;
      for (const L of legEls) {
        const w = Math.sin(t * speed + L.ph);
        const a = L.s > 0 ? L.base + w * amp : 180 - L.base - w * amp;
        const b1 = (L.b1 + Math.sin(t * speed + L.ph + 1) * amp * 0.6) * L.s;
        const b2 = (L.b2 + Math.sin(t * speed + L.ph + 2) * amp * 0.5) * L.s;
        L.g.setAttribute("transform", `translate(${11 * L.s} ${L.y}) rotate(${a})`);
        L.j1.setAttribute("transform", `translate(${L.f} 0) rotate(${b1})`);
        L.j2.setAttribute("transform", `translate(${L.t} 0) rotate(${b2})`);
      }
      palps.forEach((p, i) => p.setAttribute("transform", `rotate(${Math.sin(t * speed * 1.3 + i) * (4 + spy.struggle * 10)} ${i ? 6 : -6} 31)`));
      const sway = Math.sin(t * 1.6) * 3 * (1 - spy.struggle);
      sp.style.transform = `translate(${spy.x - hookX + sway}px, ${spy.y - hookY}px) rotate(${spy.rot + sway * 1.5}deg) scale(${spy.sc}, ${spy.sc * (1 + Math.sin(t * 0.9) * 0.02)})`;
      sp.style.transformOrigin = `${hookX}px ${hookY}px`;
      th.style.left = `${spy.x + sway - 0.6}px`;
      // --- agua ---
      if (water.lvl < H + 50) {
        const pts = (off, A, k1, k2, sp1, sp2) => {
          let d = `M0 ${H + 10}`;
          for (let x = 0; x <= W + 20; x += 20) {
            const y = water.lvl + off + A * (Math.sin(x * k1 + t * sp1) * 0.65 + Math.sin(x * k2 - t * sp2) * 0.35);
            d += ` L${x} ${y.toFixed(1)}`;
          }
          return d;
        };
        const A = water.amp;
        pB.setAttribute("d", pts(-14, A * 0.8, 0.007, 0.019, 2.1, 1.4) + ` L${W + 20} ${H + 10} Z`);
        const front = pts(0, A, 0.009, 0.023, 2.8 * water.chop, 1.9);
        pF.setAttribute("d", front + ` L${W + 20} ${H + 10} Z`);
        pFoam.setAttribute("d", front.replace(/^M0 [\d.]+ L/, "M"));
        if (wob) wob.setAttribute("baseFrequency", `${(0.01 + Math.sin(t * 2) * 0.003).toFixed(4)} ${(0.028 + Math.cos(t * 1.7) * 0.006).toFixed(4)}`);
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    // burbujas (cuando la cabra está bajo el agua)
    const bub = stage.querySelector(".bubbles");
    const bubbles = () => {
      for (let i = 0; i < 26; i++) {
        const b = document.createElement("i"), s = rnd(6, 20);
        b.style.cssText = `width:${s}px;height:${s}px;left:${mouth.x + rnd(-r.width * 0.25, r.width * 0.25)}px;top:${mouth.y - r.height * rnd(0, 0.5)}px`;
        bub.appendChild(b);
        gsap.fromTo(b, { opacity: 0, scale: 0.3 }, { opacity: 0.9, scale: 1, duration: 0.3, delay: i * 0.05 });
        gsap.to(b, { y: -rnd(H * 0.4, H * 0.9), x: () => rnd(-40, 40), duration: rnd(1.4, 2.4), delay: i * 0.05, ease: "power1.in", onComplete: () => b.remove() });
      }
    };

    // gotas para la sacudida
    const splash = stage.querySelector(".splash");
    const drops = Array.from({ length: 46 }, () => { const d = document.createElement("i"); d.className = "drop"; splash.appendChild(d); return d; });
    gsap.set(drops, { left: () => r.left + r.width * rnd(0.15, 0.85), top: () => r.top + r.height * rnd(0.1, 0.9), scale: 0, opacity: 0 });

    const end = () => {
      cancelAnimationFrame(raf); stage.remove();
      gsap.set(head, { rotate: 0, x: 0, y: 0 }); gsap.set(hero, { clearProps: "transform" });
      goat.classList.remove("wet", "under");
      running = false; window.MV_SECRET_RUNNING = false;
    };
    const tl = gsap.timeline({ onComplete: end });
    const stopAt = mouth.y - sh * (58 / 140) + r.height * 0.01; // el cuerpo queda frente a la boca
    tl
      // 1 · la araña baja de su hilo
      .to(spy, { y: stopAt, duration: 2.4, ease: "power1.inOut", onUpdate: () => (th.style.height = `${Math.max(0, spy.y)}px`) }, 0)
      .to(spy, { y: stopAt - 22, duration: 0.35, yoyo: true, repeat: 3, ease: "sine.inOut", onUpdate: () => (th.style.height = `${spy.y}px`) }, 2.45)
      .to(spy, { rot: 18, duration: 0.5, yoyo: true, repeat: 1, ease: "sine.inOut" }, 2.4)
      // 2 · la cabra la ve… y se la come
      .to(head, { rotate: -4, duration: 0.3, ease: "power2.out" }, 3.5)
      .to(spy, { struggle: 1, duration: 0.3 }, 3.7)
      .to(jaw, { y: "4.5%", duration: 0.14, ease: "power2.out" }, 3.95)
      .to(spy, { y: mouth.y + r.height * 0.02, sc: 0.18, duration: 0.24, ease: "power3.in" }, 4.05)
      .to(th, { height: 0, duration: 0.35, ease: "power2.out" }, 4.15)
      .set(sp, { opacity: 0 }, 4.3)
      .to(jaw, { y: "0%", duration: 0.1, ease: "power2.in" }, 4.28)
      .call(() => sfx("meh-1"), null, 4.3)
      .to(jaw, { y: "1.6%", yoyo: true, repeat: 7, duration: 0.11, ease: "sine.inOut" }, 4.4)
      .fromTo(".sw-1", { scale: 0.3, opacity: 0, rotate: -12 }, { scale: 1, opacity: 1, rotate: -6, duration: 0.35, ease: "back.out(2.6)" }, 4.35)
      .to(".sw-1", { opacity: 0, y: -30, duration: 0.4 }, 5.3)
      .to(head, { rotate: 0, duration: 0.4 }, 5.3)
      // 3 · tiembla la pantalla… y se inunda
      .to(hero, { keyframes: { x: [0, -6, 6, -5, 5, -3, 3, 0], y: [0, 2, -2, 2, -1, 1, 0, 0] }, duration: 0.7, ease: "none" }, 5.7)
      .set(water, { lvl: H + 40, amp: 26 }, 5.9)
      .to(water, { lvl: -60, duration: 1.7, ease: "power2.in" }, 6.0)
      .to(water, { amp: 40, chop: 1.6, duration: 1.0 }, 6.0)
      .call(() => goat.classList.add("under"), null, 7.0)
      .to(head, { rotate: 3, y: -10, duration: 1.2, yoyo: true, repeat: 1, ease: "sine.inOut" }, 7.2)
      .call(bubbles, null, 7.3)
      // 4 · el agua se va
      .to(water, { lvl: H + 80, amp: 18, chop: 1, duration: 1.4, ease: "power2.in" }, 9.4)
      .call(() => { goat.classList.remove("under"); goat.classList.add("wet"); }, null, 10.0)
      .to(drops, { scale: () => rnd(0.5, 1.2), opacity: 0.95, duration: 0.15, stagger: 0.008 }, 10.1)
      .to(drops, { y: () => rnd(10, 50), duration: 0.8, ease: "power1.in", stagger: 0.008 }, 10.2)
      // 5 · se sacude como un perro… y listo
      .to(head, { keyframes: { rotate: [0, 15, -15, 13, -13, 10, -10, 6, -6, 3, 0], x: [0, 14, -14, 12, -12, 8, -8, 4, -4, 2, 0] }, duration: 1.25, ease: "none" }, 11.0)
      .to(drops, { x: (i) => (i % 2 ? 1 : -1) * rnd(140, 420), y: () => rnd(-260, 60), opacity: 0, scale: 0.3, duration: 0.85, ease: "power2.out", stagger: 0.012 }, 11.1)
      .call(() => goat.classList.remove("wet"), null, 12.0)
      .call(() => sfx("meh-largo"), null, 12.3)
      .to(head, { y: -12, duration: 0.22, yoyo: true, repeat: 1, ease: "power2.out" }, 12.3);
  }

  window.MV_SECRET = play;

  // Atajo: 5 toques seguidos en el logo de la cabra (arriba a la izquierda)
  const logo = $(".nav-logo");
  let taps = 0, timer;
  logo && logo.addEventListener("click", (e) => {
    taps++; clearTimeout(timer); timer = setTimeout(() => (taps = 0), 1600);
    if (taps >= 5) { e.preventDefault(); taps = 0; play(); }
    else if (taps > 1) e.preventDefault();
  });

  // Desde el perfil: /?secreto=cabra
  if (new URLSearchParams(location.search).get("secreto") === "cabra") {
    history.replaceState(null, "", location.pathname);
    const wait = setInterval(() => {
      if (!document.body.classList.contains("is-loading") && !document.getElementById("intro")) { clearInterval(wait); setTimeout(play, 1600); }
    }, 300);
  }
})();
