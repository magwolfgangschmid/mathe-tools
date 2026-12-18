/* =========================================================
   shared/components.js – Web Components für das Mathe-Portal
   Enthält:
   - <app-header>        Kopfleiste: Zurück-Button, Titel, Hell/Dunkel-Schalter
   - <app-mode-toolbar>  Tabs (Üben/Regeln), Manuell/Adaptiv, Schwellenregler

   Einbinden (im <head>, ohne defer, damit der Dark-Mode vor dem
   ersten Zeichnen gesetzt wird):
   <link rel="stylesheet" href="../../shared/style.css">
   <script src="../../shared/components.js">   (Tag-Ende wie üblich)

   Die Komponenten nutzen kein Shadow DOM, damit shared/style.css
   (Farbvariablen, .chip, .card …) direkt greift.
   ========================================================= */
(function () {
  'use strict';

  /* ---------- Theme (Hell / Dunkel / Teal), geteilt über localStorage ---------- */
  const KEY = 'theme';                       // gleicher Schlüssel wie in den bisherigen Apps
  const THEMES = ['light', 'dark', 'teal'];
  const root = document.documentElement;

  function normalizeTheme(val) {
    if (val === 'sepia') return 'teal';
    return THEMES.includes(val) ? val : null;
  }
  function stored() {
    try { return normalizeTheme(localStorage.getItem(KEY)); } catch (e) { return null; }
  }
  function currentTheme() {
    if (root.classList.contains('dark')) return 'dark';
    if (root.classList.contains('teal') || root.classList.contains('sepia')) return 'teal';
    return 'light';
  }

  function apply(theme) {
    const t = normalizeTheme(theme) || 'light';
    root.classList.remove('light', 'dark', 'teal', 'sepia');
    root.classList.add(t);
    root.dataset.theme = t;
    root.style.colorScheme = t === 'dark' ? 'dark' : 'light';
    document.dispatchEvent(new CustomEvent('themechange', { detail: { theme: t } }));
  }
  function setTheme(theme) {
    const t = normalizeTheme(theme) || 'light';
    try { localStorage.setItem(KEY, t); } catch (e) {}
    apply(t);
  }
  function nextTheme(theme) {
    const cur = normalizeTheme(theme) || currentTheme();
    const idx = THEMES.indexOf(cur);
    return THEMES[(idx + 1) % THEMES.length];
  }
  function cycleTheme() {
    setTheme(nextTheme(currentTheme()));
  }

  // Beim Laden: gespeicherte Wahl, sonst Systemeinstellung
  apply(stored() || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
  // Wechsel in einem anderen Browser-Tab übernehmen
  addEventListener('storage', function (e) {
    if (e.key === KEY && e.newValue) apply(e.newValue);
  });

  /* ---------- Hilfsfunktionen ---------- */
  // Attribut als Schalter lesen: fehlt es, gilt def; "false" schaltet aus
  function flag(el, name, def) {
    return el.hasAttribute(name) ? el.getAttribute(name) !== 'false' : def;
  }
  function svg(path) {
    return '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" ' +
      'stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + path + '</svg>';
  }
  const ICON = {
    back: '<path d="M15 6l-6 6 6 6"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
    teal: '<path d="M12 3.25c4.3 4.9 6.5 8.1 6.5 11.15a6.5 6.5 0 0 1-13 0c0-3.05 2.2-6.25 6.5-11.15z"/>'
  };
  function refs(el) {
    const r = {};
    el.querySelectorAll('[data-ref]').forEach(function (n) { r[n.dataset.ref] = n; });
    return r;
  }

  /* =========================================================
     <app-header>
     Attribute:
       title       Seitentitel
       subtitle    kleine Zeile unter dem Titel (optional)
       back-url    Ziel des Zurück-Buttons, z. B. "../../"
                   "history" = Schritt zurück im Browserverlauf
                   fehlt das Attribut, wird der Button ausgeblendet
       back-label  Beschriftung des Buttons (Standard: "Zurück")
     Hinweis: Das title-Attribut wird intern übernommen und vom Element
     entfernt, damit der Browser keinen Tooltip über der ganzen Leiste zeigt.
     ========================================================= */
  class AppHeader extends HTMLElement {
    static get observedAttributes() { return ['title', 'subtitle', 'back-url', 'back-label']; }

    get heading() { return this._title || ''; }

    connectedCallback() {
      if (!this._ready) {
        this.innerHTML =
          '<div class="portal-header">' +
            '<a class="portal-btn portal-back" data-ref="back" href="#">' + svg(ICON.back) +
              '<span class="portal-back-label" data-ref="backLabel"></span></a>' +
            '<div class="portal-heading">' +
              '<h1 class="portal-title" data-ref="title"></h1>' +
              '<p class="portal-subtitle mute small" data-ref="sub"></p></div>' +
            '<button type="button" class="portal-btn portal-theme" data-ref="theme"></button>' +
          '</div>';
        this._r = refs(this);
        this._r.back.addEventListener('click', (e) => {
          if (this.getAttribute('back-url') === 'history') { e.preventDefault(); history.back(); }
        });
        this._r.theme.addEventListener('click', () => cycleTheme());
        this._ready = true;
      }
      this._onTheme = () => this._renderTheme();
      document.addEventListener('themechange', this._onTheme);
      this._render();
    }

    disconnectedCallback() { document.removeEventListener('themechange', this._onTheme); }

    attributeChangedCallback() { if (this._ready) this._render(); }

    _render() {
      const r = this._r;
      const t = this.getAttribute('title');
      if (t !== null) { this._title = t; this.removeAttribute('title'); }   // kein Tooltip
      r.title.textContent = this._title || '';

      const sub = this.getAttribute('subtitle') || '';
      r.sub.textContent = sub;
      r.sub.classList.toggle('hidden', !sub);

      const url = this.getAttribute('back-url');
      const label = this.getAttribute('back-label') || 'Zurück';
      r.back.classList.toggle('hidden', !url);
      r.back.href = !url || url === 'history' ? '#' : url;
      r.backLabel.textContent = label;
      r.back.setAttribute('aria-label', label);

      this._renderTheme();
    }

    _renderTheme() {
      const cur = currentTheme();
      const nxt = nextTheme(cur);
      const b = this._r.theme;
      const meta = {
        light: { icon: ICON.sun,  label: 'Hell', title: 'Design: Hell' },
        dark:  { icon: ICON.moon, label: 'Dunkel', title: 'Design: Dunkel' },
        teal:  { icon: ICON.teal, label: 'Teal', title: 'Design: Teal' }
      };
      const nextLabel = { light: 'Hell', dark: 'Dunkel', teal: 'Teal' };
      const m = meta[cur] || meta.light;
      b.innerHTML = svg(m.icon) + '<span class="portal-theme-label">' + m.label + '</span>';
      b.title = m.title + ' (Klick: ' + nextLabel[nxt] + ')';
      b.setAttribute('aria-label', 'Aktuelles Design: ' + m.label + '. Zum Design ' + nextLabel[nxt] + ' wechseln');
    }
  }

  /* =========================================================
     <app-mode-toolbar>
     Attribute (ein-/ausschalten mit "true"/"false"):
       show-tabs      Tab-Umschalter Üben / Regeln        (Standard: false)
       show-mode      Manuell/Adaptiv-Umschalter          (Standard: true)
       show-slider    Schwellenregler, nur im Modus adaptiv sichtbar (Standard: true)
       slider-always  Regler auch im Modus manuell zeigen (Standard: false)
       collapsible-auto  Im Modus adaptiv ist der Regler zunächst ausgeblendet; ein weiterer Klick auf den
                      aktiven Adaptiv-/Auto-Knopf blendet ihn abwechselnd ein und aus (Fortschritt bleibt sichtbar)
       slider-text    Text über dem Regler, {n} = eingestellter Wert (Standard: „Aufstieg nach {n} richtigen Aufgaben in Folge“)
       tab            "practice" (Standard) oder "rules"
       mode           "manual" (Standard) oder "adaptive"
       threshold      richtige Aufgaben in Folge bis zum Aufstieg (Standard: 5)
       min, max       Bereich des Reglers (Standard: 3 bis 7)
       label-practice, label-rules, label-manual, label-adaptive   eigene Beschriftungen

     Ereignisse (bubbeln, nur bei Bedienung durch die Person):
       tabchange        detail: { tab }
       modechange       detail: { mode }
       thresholdchange  detail: { value }

     Eigenschaften: .tab  .mode  .threshold  (lesen und setzen)
     Methode:       .setProgress(run, infoText)  füllt den Fortschrittsbalken
                    (run richtige Aufgaben in Folge, bezogen auf .threshold)
     ========================================================= */
  let uid = 0;

  class AppModeToolbar extends HTMLElement {
    static get observedAttributes() {
      return ['show-tabs', 'show-mode', 'show-slider', 'slider-always', 'collapsible-auto', 'slider-text', 'tab', 'mode', 'threshold', 'min', 'max',
              'label-practice', 'label-rules', 'label-manual', 'label-adaptive'];
    }

    get tab() { return this.getAttribute('tab') === 'rules' ? 'rules' : 'practice'; }
    set tab(v) { this.setAttribute('tab', v); }
    get mode() { return this.getAttribute('mode') === 'adaptive' ? 'adaptive' : 'manual'; }
    set mode(v) { this.setAttribute('mode', v); }
    get min() { const v = parseInt(this.getAttribute('min'), 10); return isNaN(v) ? 3 : v; }
    get max() { const v = parseInt(this.getAttribute('max'), 10); return isNaN(v) ? 7 : v; }
    get threshold() {
      const v = parseInt(this.getAttribute('threshold'), 10);
      return Math.min(this.max, Math.max(this.min, isNaN(v) ? 5 : v));
    }
    set threshold(v) { this.setAttribute('threshold', v); }

    connectedCallback() {
      if (!this._ready) {
        const id = 'toolbar-range-' + (++uid);
        this.innerHTML =
          '<nav class="toolbar-tabs grid-2" role="tablist" data-ref="tabs">' +
            '<button type="button" class="chip" role="tab" data-tab="practice" data-ref="tabP"></button>' +
            '<button type="button" class="chip" role="tab" data-tab="rules" data-ref="tabR"></button>' +
          '</nav>' +
          '<section class="card pad stack toolbar-controls" data-ref="controls">' +
            '<div data-ref="modeBox"><h2>Modus</h2><div class="row">' +
              '<button type="button" class="chip chip--grow" data-mode="manual" data-ref="mManual"></button>' +
              '<button type="button" class="chip chip--grow" data-mode="adaptive" data-ref="mAdaptive"></button>' +
            '</div></div>' +
            '<div class="stack-sm" data-ref="sliderBox">' +
              '<div class="stack-sm" data-ref="sliderCtl">' +
                '<label class="lbl" for="' + id + '"><span data-ref="lt1"></span><span data-ref="val"></span><span data-ref="lt2"></span></label>' +
                '<input id="' + id + '" type="range" step="1" data-ref="range">' +
              '</div>' +
              '<div class="progress"><div data-ref="bar"></div></div>' +
              '<p class="mute small" data-ref="info"></p>' +
            '</div>' +
          '</section>';
        this._r = refs(this);
        const r = this._r;

        r.tabs.addEventListener('click', (e) => {
          const b = e.target.closest('[data-tab]');
          if (!b || b.dataset.tab === this.tab) return;
          this.tab = b.dataset.tab;
          this._emit('tabchange', { tab: this.tab });
        });
        r.modeBox.addEventListener('click', (e) => {
          const b = e.target.closest('[data-mode]');
          if (!b) return;
          if (b.dataset.mode === this.mode) {            // weiterer Klick auf den aktiven Auto-Knopf: Schwelle ein-/ausblenden
            if (b.dataset.mode === 'adaptive' && flag(this, 'collapsible-auto', false)) { this._open = !this._open; this._render(); }
            return;
          }
          this._open = false;
          this.mode = b.dataset.mode;
          this._emit('modechange', { mode: this.mode });
        });
        r.range.addEventListener('input', () => {
          this.threshold = r.range.value;
          this._emit('thresholdchange', { value: this.threshold });
        });
        this._ready = true;
      }
      this._render();
    }

    attributeChangedCallback() { if (this._ready) this._render(); }

    setProgress(run, info) {
      this._run = run;
      if (info != null) this._r.info.textContent = info;
      if (this._ready) this._paintBar();
    }

    _emit(name, detail) { this.dispatchEvent(new CustomEvent(name, { detail, bubbles: true })); }

    _paintBar() {
      this._r.bar.style.width = Math.min(100, (this._run || 0) / this.threshold * 100) + '%';
    }

    _render() {
      const r = this._r;
      const showTabs = flag(this, 'show-tabs', false);
      const showMode = flag(this, 'show-mode', true);
      const sliderOn = flag(this, 'show-slider', true) && (this.mode === 'adaptive' || flag(this, 'slider-always', false));

      r.tabs.classList.toggle('hidden', !showTabs);
      r.modeBox.classList.toggle('hidden', !showMode);
      r.sliderBox.classList.toggle('hidden', !sliderOn);
      r.controls.classList.toggle('hidden', !showMode && !sliderOn);

      r.tabP.textContent = this.getAttribute('label-practice') || 'Üben / Training';
      r.tabR.textContent = this.getAttribute('label-rules') || 'Regeln & Herleitung';
      r.mManual.textContent = this.getAttribute('label-manual') || 'Manuell';
      r.mAdaptive.textContent = this.getAttribute('label-adaptive') || 'Adaptiv';

      r.tabs.querySelectorAll('[data-tab]').forEach((b) => {
        const on = b.dataset.tab === this.tab;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-selected', String(on));
      });
      r.modeBox.querySelectorAll('[data-mode]').forEach((b) => {
        const on = b.dataset.mode === this.mode;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-pressed', String(on));
      });

      r.range.min = this.min;
      r.range.max = this.max;
      r.range.value = this.threshold;
      const parts = (this.getAttribute('slider-text') || 'Aufstieg nach {n} richtigen Aufgaben in Folge').split('{n}');
      r.lt1.textContent = parts[0]; r.val.textContent = parts.length > 1 ? this.threshold : ''; r.lt2.textContent = parts.slice(1).join('');
      const coll = flag(this, 'collapsible-auto', false);
      r.sliderCtl.classList.toggle('hidden', coll && !this._open);
      if (this.mode !== 'adaptive') this._open = false;
      if (coll && this.mode === 'adaptive') {
        r.mAdaptive.setAttribute('aria-expanded', String(!!this._open));
        r.mAdaptive.title = 'Nochmal tippen: Schwelle ' + (this._open ? 'ausblenden' : 'einblenden');
      } else { r.mAdaptive.removeAttribute('aria-expanded'); r.mAdaptive.removeAttribute('title'); }
      this._paintBar();
    }
  }

  /* ---------- Registrierung ---------- */
  if (!customElements.get('app-header')) customElements.define('app-header', AppHeader);
  if (!customElements.get('app-mode-toolbar')) customElements.define('app-mode-toolbar', AppModeToolbar);

  // Kleine API für eigene Skripte: MathPortal.theme.get() / .set('dark') / .toggle()
  // Hilfen für Apps, die ihre Inhalte neu aufbauen
  const ui = {
    // Scrollposition über einen Neuaufbau hinweg halten
    keepScroll(fn) { const x = scrollX, y = scrollY; const r = fn(); scrollTo(x, y); requestAnimationFrame(() => scrollTo(x, y)); return r; },
    // Fokus auch dann behalten, wenn das fokussierte Element neu erzeugt wurde (Suche über id bzw. data-Attribut)
    keepFocus(fn) {
      const el = document.activeElement; let sel = null;
      if (el && el !== document.body) {
        if (el.id) sel = '#' + CSS.escape(el.id);
        else {
          const host = el.closest('[id]'), at = [...el.attributes].find(a => a.name.startsWith('data-'));
          if (host && at) sel = '#' + CSS.escape(host.id) + ' [' + at.name + '="' + CSS.escape(at.value) + '"]';
        }
      }
      const r = fn();
      if (el && el !== document.body && document.activeElement !== el) {
        const n = el.isConnected ? el : (sel && document.querySelector(sel));
        if (n && !n.disabled) n.focus({ preventScroll: true });
      }
      return r;
    },
    // Elemente, die Enter/Leertaste selbst verarbeiten (Knöpfe, Links, Kontrollkästchen …); Textfelder zählen nicht
    isControl(el) {
      if (!el || !el.tagName) return false;
      if (el.tagName === 'INPUT') return /^(checkbox|radio|range|button|submit|reset|file|color)$/.test(el.type);
      return /^(BUTTON|A|SELECT|TEXTAREA|SUMMARY)$/.test(el.tagName) || el.isContentEditable;
    },
    // Weicher Rand an waagerecht scrollbaren Zeilen (Klasse .switch-grid): zeigt, dass es weitergeht
    fade(el) {
      if (!el) return;
      const max = el.scrollWidth - el.clientWidth, x = el.scrollLeft;
      el.style.setProperty('--fade-l', x > 2 ? '1.75rem' : '0px');
      el.style.setProperty('--fade-r', max - x > 2 ? '1.75rem' : '0px');
    },
    watchFade(el) {
      if (!el || el._fade) return; el._fade = true;
      const f = () => ui.fade(el);
      el.addEventListener('scroll', f, { passive: true });
      addEventListener('resize', f);
      if (window.ResizeObserver) new ResizeObserver(f).observe(el);
      requestAnimationFrame(f);
    }
  };

  window.MathPortal = {
    ui,
    theme: {
      get: currentTheme,
      set: setTheme,
      cycle: cycleTheme,
      toggle: cycleTheme,
      list: THEMES.slice()
    }
  };
})();
