/* =========================================================
   prodbykwiz — behaviour
   ========================================================= */
(() => {
  "use strict";

  const TELEGRAM = "prodbykwiz";
  const PROMO = "kwiz25";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
    const fmt = (s) => {
    if (!Number.isFinite(s)) return "00:00";
    const m = Math.floor(s / 60), x = Math.floor(s % 60);
    return `${String(m).padStart(2, "0")}:${String(x).padStart(2, "0")}`;
  };
  const hash = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };

  /* ---------- toast ---------- */
  const toast = $("[data-toast]");
  const toastText = $("[data-toast-text]");
  const toastCopy = $("[data-toast-copy]");
  let toastTimer;

  function showToast(text, { egg = false, copyValue = null, ms = 2800 } = {}) {
    clearTimeout(toastTimer);
    toast.classList.toggle("is-egg", egg);
    toastText.textContent = text;
    toastCopy.hidden = !copyValue;
    toastCopy.textContent = "скопировать";
    toastCopy.dataset.value = copyValue || "";
    toast.hidden = false;
    if (!egg) toastTimer = setTimeout(hideToast, ms);
  }
  function hideToast() { toast.hidden = true; }
  $("[data-toast-close]").addEventListener("click", hideToast);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") hideToast(); });

  async function copyText(value) {
    try {
      await navigator.clipboard.writeText(value);
      return true;
    } catch {
      const ta = Object.assign(document.createElement("textarea"), { value });
      ta.style.cssText = "position:fixed;opacity:0";
      document.body.append(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      return ok;
    }
  }
  toastCopy.addEventListener("click", async () => {
    const ok = await copyText(toastCopy.dataset.value);
    toastCopy.textContent = ok ? "скопировано" : "не вышло — выдели вручную";
  });

  /* ---------- copy contact buttons ---------- */
  $$("[data-copy]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const value = btn.dataset.copy;
      if (await copyText(value)) {
        btn.classList.add("is-done");
        btn.textContent = "скопировано";
        showToast(`> скопировано: ${value}`);
        setTimeout(() => { btn.classList.remove("is-done"); btn.textContent = "копировать"; }, 1800);
      } else {
        showToast("> не удалось скопировать — выдели текст вручную");
      }
    });
  });

  /* ---------- mobile nav ---------- */
  const burger = $("[data-burger]");
  const nav = $("#nav");
  const setNav = (open) => { burger.setAttribute("aria-expanded", String(open)); nav.classList.toggle("is-open", open); };
  burger.addEventListener("click", () => setNav(burger.getAttribute("aria-expanded") !== "true"));
  $$("a", nav).forEach((a) => a.addEventListener("click", () => setNav(false)));

  const navLinks = new Map($$("a", nav).map((a) => [a.hash.slice(1), a]));
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      const link = navLinks.get(en.target.id);
      if (link && en.isIntersecting) {
        navLinks.forEach((l) => l.classList.remove("is-active"));
        link.classList.add("is-active");
      }
    });
  }, { rootMargin: "-45% 0px -50% 0px" });
  navLinks.forEach((_, id) => { const el = document.getElementById(id); if (el) io.observe(el); });


  /* ---------- waveforms (decorative, seeded by title) ---------- */
  const BARS = 96;
  function buildWave(el, seed) {
    let rects = "";
    let h = seed;
    for (let i = 0; i < BARS; i++) {
      h = Math.imul(h ^ (h >>> 13), 2654435761) >>> 0;
      const env = 0.45 + 0.55 * Math.sin((i / BARS) * Math.PI) ** 0.6;
      const v = Math.max(0.12, env * (0.35 + (h % 1000) / 1540));
      const bh = (v * 100).toFixed(1);
      rects += `<rect x="${i * 3}" y="${((100 - bh) / 2).toFixed(1)}" width="1.6" height="${bh}"/>`;
    }
    const svg = (cls) => `<svg class="${cls}" viewBox="0 0 ${BARS * 3} 100" preserveAspectRatio="none" aria-hidden="true">${rects}</svg>`;
    el.innerHTML = svg("w-base") + svg("w-prog");
  }

  /* ---------- player ---------- */
  const audio = $("[data-audio]");
  audio.addEventListener("contextmenu", (e) => e.preventDefault());
  const tracks = $$(".track");
  let current = null;

  tracks.forEach((tr) => buildWave($("[data-wave]", tr), hash(tr.dataset.title)));

  const ui = (tr) => ({ cur: $("[data-cur]", tr), dur: $("[data-dur]", tr), wave: $("[data-wave]", tr), btn: $("[data-play]", tr) });

  function setCurrent(tr) {
    if (current === tr) return;
    if (current) {
      current.classList.remove("is-current", "is-playing");
      const u = ui(current);
      u.wave.style.setProperty("--p", "0%");
      u.cur.textContent = "00:00";
      u.btn.setAttribute("aria-label", `Играть ${current.dataset.title}`);
    }
    current = tr;
    tr.classList.add("is-current");
    audio.src = tr.dataset.src;
    pickBeat(tr.dataset.title);
  }

  function play(tr) {
    if (current === tr && !audio.paused) { audio.pause(); return; }
    setCurrent(tr);
    audio.play().catch(() => showToast("> не получилось запустить аудио"));
  }

  function syncState() {
    const playing = !audio.paused && !audio.ended;
    document.body.classList.toggle("is-playing", playing);
    if (!current) return;
    current.classList.toggle("is-playing", playing);
    ui(current).btn.setAttribute("aria-label", `${playing ? "Пауза" : "Играть"} ${current.dataset.title}`);
  }
  audio.addEventListener("play", syncState);
  audio.addEventListener("pause", syncState);
  audio.addEventListener("ended", () => {
    syncState();
    const next = tracks[tracks.indexOf(current) + 1];
    if (next) play(next);
  });
  audio.addEventListener("loadedmetadata", () => { if (current) ui(current).dur.textContent = fmt(audio.duration); });
  audio.addEventListener("timeupdate", () => {
    if (!current || !audio.duration) return;
    const u = ui(current);
    const p = (audio.currentTime / audio.duration) * 100;
    u.cur.textContent = fmt(audio.currentTime);
    u.wave.style.setProperty("--p", `${p}%`);
    u.wave.setAttribute("aria-valuenow", String(Math.round(p)));
  });

  tracks.forEach((tr) => {
    const u = ui(tr);
    u.btn.addEventListener("click", () => play(tr));

    // seek: click / drag on the waveform
    const seekTo = (clientX) => {
      const r = u.wave.getBoundingClientRect();
      const ratio = Math.min(1, Math.max(0, (clientX - r.left) / r.width));
      if (current !== tr) { setCurrent(tr); audio.play().catch(() => {}); }
      const apply = () => { audio.currentTime = ratio * audio.duration; };
      audio.duration ? apply() : audio.addEventListener("loadedmetadata", apply, { once: true });
    };
    u.wave.addEventListener("pointerdown", (e) => {
      u.wave.setPointerCapture(e.pointerId);
      seekTo(e.clientX);
      const move = (ev) => seekTo(ev.clientX);
      u.wave.addEventListener("pointermove", move);
      u.wave.addEventListener("pointerup", () => u.wave.removeEventListener("pointermove", move), { once: true });
    });
    u.wave.addEventListener("keydown", (e) => {
      if (current !== tr || !audio.duration) return;
      if (e.key === "ArrowRight") { audio.currentTime = Math.min(audio.duration, audio.currentTime + 5); e.preventDefault(); }
      if (e.key === "ArrowLeft") { audio.currentTime = Math.max(0, audio.currentTime - 5); e.preventDefault(); }
    });

    $("[data-buy]", tr).addEventListener("click", () => pickBeat(tr.dataset.title));
  });

  // Space = play/pause (вне полей и кнопок)
  document.addEventListener("keydown", (e) => {
    if (e.code !== "Space" || e.target.closest("input, textarea, button, a, [role=slider]")) return;
    e.preventDefault();
    if (current) audio.paused ? audio.play() : audio.pause();
    else play(tracks[0]);
  });

  /* ---------- licenses: выбранный бит + заказ ---------- */
  let picked = null;
  const pickedBox = $("[data-picked]");
  function pickBeat(title) {
    picked = title;
    pickedBox.hidden = false;
    $("[data-picked-title]").textContent = title;
  }
  $$("[data-order]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const text = `Привет! Хочу купить бит${picked ? ` «${picked}»` : ""} — лицензия ${btn.dataset.order}.`;
      const ok = await copyText(text);
      window.open(`https://t.me/${TELEGRAM}`, "_blank", "noopener");
      showToast(ok ? "> текст заявки скопирован — вставь его в чат" : `> напиши: ${text}`, { copyValue: text, ms: 6000 });
    });
  });

  /* ---------- появление: включение экрана и проявка блоков ---------- */
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let loaded = false;
  const markLoaded = () => { if (!loaded) { loaded = true; document.body.classList.add("is-loaded"); } };
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(markLoaded);
  setTimeout(markLoaded, 1200);

  const revealTargets = [
    ...$$(".section__head"), ...$$(".track"), ...$$(".tariff"), ...$$(".about__note"), ...$$(".about__side"),
    ...$$(".link-row"), ...$$(".section .note"), ...$$(".title"),
  ];
  revealTargets.forEach((el) => {
    el.dataset.reveal = "";
    const sibs = [...el.parentElement.children];
    el.style.setProperty("--i", String(Math.min(sibs.indexOf(el), 6)));
  });
  const revealIO = new IntersectionObserver((entries) => {
    entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add("is-in"); revealIO.unobserve(en.target); } });
  }, { rootMargin: "0px 0px -8% 0px" });
  revealTargets.forEach((el) => revealIO.observe(el));
  // запасной путь: при быстрой прокрутке всё, что уже выше низа экрана, проявляется сразу
  let revealRaf = 0;
  const revealPassed = () => {
    revealRaf = 0;
    revealTargets.forEach((el) => {
      if (!el.classList.contains("is-in") && el.getBoundingClientRect().top < innerHeight * 0.95) {
        el.classList.add("is-in"); revealIO.unobserve(el);
      }
    });
  };
  addEventListener("scroll", () => { if (!revealRaf) revealRaf = requestAnimationFrame(revealPassed); }, { passive: true });
  revealPassed();

  /* ---------- свет за курсором ---------- */
  const halo = $("[data-halo]");
  if (halo && !reduceMotion && matchMedia("(pointer: fine)").matches) {
    let tx = innerWidth / 2, ty = innerHeight / 3, x = tx, y = ty, raf = 0;
    const tick = () => {
      x += (tx - x) * 0.14; y += (ty - y) * 0.14;
      halo.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.5 ? requestAnimationFrame(tick) : 0;
    };
    addEventListener("pointermove", (e) => {
      tx = e.clientX; ty = e.clientY; halo.classList.add("is-on");
      if (!raf) raf = requestAnimationFrame(tick);
    }, { passive: true });
    document.addEventListener("pointerleave", () => halo.classList.remove("is-on"));
  }

  /* ---------- easter egg: 5 кликов по звезде в лого ---------- */
  const lamp = $("[data-lamp]");
  let clicks = 0, resetTimer;
  lamp.addEventListener("click", () => {
    clicks += 1;
    clearTimeout(resetTimer);
    resetTimer = setTimeout(() => { clicks = 0; lamp.classList.remove("is-flicker"); }, 1600);
    lamp.style.setProperty("--flick", `${(1.4 / clicks).toFixed(2)}s`);
    lamp.classList.add("is-flicker");
    if (clicks >= 5) {
      clicks = 0;
      clearTimeout(resetTimer);
      setTimeout(() => lamp.classList.remove("is-flicker"), 900);
      showToast(`> звезда упала. промокод ${PROMO} — скидка 25% на первый бит.`, { egg: true, copyValue: PROMO });
      toastCopy.focus({ preventScroll: true });
    }
  });

  console.log(
    "%c prodbykwiz %c\n> полез в консоль — уважаю.\n> промокод: %c" + PROMO + "%c — скидка 25% на первый бит. назови его при заказе.",
    "background:#0c1f4a;color:#eef3fa;font:700 13px monospace;padding:2px 6px", "color:#4f6489;font-family:monospace",
    "background:#0c1f4a;color:#eef3fa;font-family:monospace;font-weight:700;padding:1px 6px", "color:#4f6489;font-family:monospace"
  );
})();
