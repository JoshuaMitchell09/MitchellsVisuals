/* =========================================================
   ANIMACIÓN SECRETA 🕷️🌊🐐
   La cabra de la portada se come una araña, le cae una ola
   y se sacude como si nada.
   Se activa:
     - desde Perfil → Ajustes → "Animación secreta" (abre /?secreto=cabra)
     - tocando 5 veces seguidas el logo de la cabra (arriba a la izquierda)
   ========================================================= */
(() => {
  const $ = (s) => document.querySelector(s);
  let running = false;

  const SPIDER = `<svg viewBox="-40 -30 80 70" width="100%" height="100%" aria-hidden="true">
    <g stroke="#111" stroke-width="3.2" stroke-linecap="round" fill="none" class="sp-legs">
      <path class="lg l1" d="M-8 2 Q-24 -14 -34 -4"/><path class="lg l2" d="M-9 6 Q-28 0 -37 12"/><path class="lg l3" d="M-8 10 Q-26 16 -32 30"/><path class="lg l4" d="M-6 13 Q-16 26 -20 38"/>
      <path class="lg r1" d="M8 2 Q24 -14 34 -4"/><path class="lg r2" d="M9 6 Q28 0 37 12"/><path class="lg r3" d="M8 10 Q26 16 32 30"/><path class="lg r4" d="M6 13 Q16 26 20 38"/>
    </g>
    <ellipse cx="0" cy="12" rx="11" ry="13" fill="#141414"/>
    <circle cx="0" cy="-3" r="8" fill="#1c1c1c"/>
    <circle cx="-3" cy="-5" r="2.4" fill="#fff"/><circle cx="3" cy="-5" r="2.4" fill="#fff"/>
    <circle cx="-3" cy="-4.4" r="1.1" fill="#111"/><circle cx="3" cy="-4.4" r="1.1" fill="#111"/>
    <path d="M-5 16 Q0 20 5 16" stroke="#ff4a1c" stroke-width="2" fill="none"/>
  </svg>`;

  const WAVE = `<svg viewBox="0 0 1600 1000" preserveAspectRatio="none" width="100%" height="100%" aria-hidden="true">
    <defs>
      <linearGradient id="sw-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5fd0ff"/><stop offset=".45" stop-color="#1f7fd6"/><stop offset="1" stop-color="#0b3b7a"/></linearGradient>
    </defs>
    <path d="M0 1000 L0 520 C 160 430 260 300 430 240 C 600 180 760 250 820 380 C 760 330 690 330 650 390 C 820 360 980 420 1120 520 C 1260 610 1420 560 1600 470 L1600 1000 Z" fill="url(#sw-g)"/>
    <path d="M430 240 C 600 180 760 250 820 380 C 760 330 690 330 650 390 C 700 300 600 250 500 270 Z" fill="#e8fbff" opacity=".9"/>
    <path d="M0 520 C 160 430 260 300 430 240" stroke="#fff" stroke-width="14" fill="none" stroke-linecap="round" opacity=".85"/>
    <path d="M650 390 C 820 360 980 420 1120 520 C 1260 610 1420 560 1600 470" stroke="#fff" stroke-width="10" fill="none" stroke-linecap="round" opacity=".6"/>
  </svg>`;

  function sfx(name) { try { window.SFX && window.SFX.play(name); } catch (e) {} }

  async function play() {
    const goat = $(".hero-goat");
    if (running || !goat || !window.gsap) return;
    running = true;
    document.body.classList.remove("menu-open");
    if (scrollY > 40) { scrollTo({ top: 0, behavior: "smooth" }); await new Promise((r) => setTimeout(r, 700)); }
    window.MV_SECRET_RUNNING = true;
    // se mueven las imágenes de adentro, sin tocar la posición de la cabeza
    const head = goat.querySelectorAll(".hg-face, .hg-jaw");
    gsap.set(head, { transformOrigin: "50% 60%" });

    const r = goat.getBoundingClientRect();
    const mouth = { x: r.left + r.width * 0.5, y: r.top + r.height * 0.8 };
    const stage = document.createElement("div");
    stage.className = "secret-stage";
    stage.innerHTML = `
      <div class="sp-thread"></div>
      <div class="sp">${SPIDER}</div>
      <div class="sp-word sw-1">¡ÑAM!</div>
      <div class="wave">${WAVE}</div>
      <div class="splash"></div>
      <div class="sp-word sw-2">…como si nada 😎</div>`;
    document.body.appendChild(stage);
    const sp = stage.querySelector(".sp"), th = stage.querySelector(".sp-thread"), jaw = goat.querySelector(".hg-jaw");
    const size = Math.max(42, r.width * 0.11);
    gsap.set(sp, { width: size, height: size, left: mouth.x - size / 2, top: -size * 1.4 });
    gsap.set(th, { left: mouth.x - 1, height: 0 });
    gsap.set(".sw-1", { left: mouth.x, top: mouth.y - r.height * 0.55 });
    gsap.set(".sw-2", { left: r.left + r.width / 2, top: r.top + r.height * 0.06 });

    // gotas que salen volando al sacudirse
    const drops = [];
    for (let i = 0; i < 26; i++) { const d = document.createElement("i"); d.className = "drop"; stage.querySelector(".splash").appendChild(d); drops.push(d); }
    gsap.set(drops, { left: () => r.left + r.width * gsap.utils.random(0.2, 0.8), top: () => r.top + r.height * gsap.utils.random(0.15, 0.85), scale: 0, opacity: 0 });

    const legs = gsap.timeline({ repeat: -1, yoyo: true }).to(stage.querySelectorAll(".lg"), { rotate: (i) => (i % 2 ? 10 : -10), transformOrigin: "50% 0%", duration: 0.12, stagger: 0.03 });
    const tl = gsap.timeline({ onComplete: () => { legs.kill(); stage.remove(); gsap.set(head, { rotate: 0, x: 0 }); goat.classList.remove("wet"); running = false; window.MV_SECRET_RUNNING = false; } });

    tl
      // 1 · baja la araña colgando del hilo
      .to(th, { height: mouth.y - r.height * 0.02, duration: 1.8, ease: "power1.inOut" }, 0)
      .to(sp, { top: mouth.y - r.height * 0.02 - size / 2, duration: 1.8, ease: "power1.inOut" }, 0)
      .to(sp, { rotate: 8, yoyo: true, repeat: 5, duration: 0.3, ease: "sine.inOut" }, 0)
      .to(sp, { y: -14, yoyo: true, repeat: 3, duration: 0.25, ease: "sine.inOut" }, 1.9)
      // 2 · la cabra la mira… y se la come
      .to(head, { rotate: -4, duration: 0.3, ease: "power2.out" }, 2.6)
      .to(jaw, { y: "4%", duration: 0.14, ease: "power2.out" }, 3.05)
      .to(sp, { top: mouth.y - size * 0.3, scale: 0.25, opacity: 0, duration: 0.22, ease: "power3.in" }, 3.15)
      .to(th, { height: 0, duration: 0.25, ease: "power2.in" }, 3.2)
      .to(jaw, { y: "0%", duration: 0.1, ease: "power2.in" }, 3.38)
      .call(() => sfx("meh-1"), null, 3.4)
      .to(jaw, { y: "1.6%", yoyo: true, repeat: 7, duration: 0.11, ease: "sine.inOut" }, 3.5)
      .fromTo(".sw-1", { scale: 0.3, opacity: 0, rotate: -12 }, { scale: 1, opacity: 1, rotate: -6, duration: 0.35, ease: "back.out(2.6)" }, 3.45)
      .to(".sw-1", { opacity: 0, y: -30, duration: 0.4 }, 4.5)
      .to(head, { rotate: 0, duration: 0.4 }, 4.4)
      // 3 · ¡ola!
      .fromTo(".wave", { xPercent: -110, yPercent: 10 }, { xPercent: 5, yPercent: 0, duration: 1.05, ease: "power2.in" }, 4.9)
      .call(() => goat.classList.add("wet"), null, 5.85)
      .to(".wave", { yPercent: 105, duration: 0.7, ease: "power2.in" }, 6.0)
      .to(".splash", { opacity: 1, duration: 0.01 }, 5.9)
      .to(drops, { scale: () => gsap.utils.random(0.5, 1.2), opacity: 0.95, duration: 0.15, stagger: 0.01 }, 5.9)
      .to(drops, { y: () => gsap.utils.random(20, 80), duration: 0.9, ease: "power1.in", stagger: 0.01 }, 6.0)
      // 4 · se sacude como un perro… y como si nada
      .to(head, { keyframes: { rotate: [0, 14, -14, 12, -12, 9, -9, 6, -6, 3, 0], x: [0, 12, -12, 10, -10, 6, -6, 4, -4, 2, 0] }, duration: 1.2, ease: "none" }, 7.0)
      .to(drops, { x: (i) => (i % 2 ? 1 : -1) * gsap.utils.random(120, 360), y: () => gsap.utils.random(-220, 60), opacity: 0, scale: 0.3, duration: 0.8, ease: "power2.out", stagger: 0.015 }, 7.1)
      .call(() => goat.classList.remove("wet"), null, 7.9)
      .call(() => sfx("meh-largo"), null, 8.2)
      .to(head, { y: -14, duration: 0.25, yoyo: true, repeat: 1, ease: "power2.out" }, 8.2)
      .fromTo(".sw-2", { opacity: 0, y: 14, scale: 0.8 }, { opacity: 1, y: 0, scale: 1, duration: 0.4, ease: "back.out(2)" }, 8.4)
      .to(".sw-2", { opacity: 0, duration: 0.5 }, 10.4);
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
