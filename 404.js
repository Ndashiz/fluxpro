class Component extends DCLogic {
  constructor(props) { super(props); this.state = { lang: null, langueOuverte: false, menuOuvert: Boolean(props.ouvert), fondu: false, copie: null, plis: {}, defile: false, section: null, auContact: false }; this.suivre = this.suivre.bind(this); this.dehors = this.dehors.bind(this); }
  componentDidMount() {
    window.addEventListener('scroll', this.suivre, { passive: true, capture: true });
    window.addEventListener('resize', this.suivre);
    document.addEventListener('pointerdown', this.dehors);
    this.suivre();
    this.pose = setTimeout(() => this.preparer(), 120);
  }
  componentDidUpdate() { this.suivre(); }
  componentWillUnmount() {
    [this.minuteur, this.attente, this.annonce, this.pose].forEach(clearTimeout);
    if (this.guet) this.guet.disconnect();
    window.removeEventListener('scroll', this.suivre, { capture: true });
    window.removeEventListener('resize', this.suivre);
    document.removeEventListener('pointerdown', this.dehors);
  }
  // Fondu des sections : seulement sur une page qui défile, et seulement pour ce qui est encore sous l'écran.
  preparer() {
    const page = document.scrollingElement;
    if (!this.el || !page || page.scrollHeight < page.clientHeight + 200 || !('IntersectionObserver' in window)) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    this.guet = new IntersectionObserver((vues) => vues.forEach((v) => {
      if (!v.isIntersecting) return;
      this.guet.unobserve(v.target);
      v.target.setAttribute('data-vue', 'oui');
    }), { rootMargin: '0px 0px -8% 0px' });
    this.el.querySelectorAll('main > section').forEach((s) => {
      if (s.getBoundingClientRect().top < window.innerHeight) return;
      s.setAttribute('data-vue', 'non');
      this.guet.observe(s);
    });
  }
  dehors(e) {
    if (!this.el || !(this.state.menuOuvert || this.state.langueOuverte)) return;
    const chemin = e.composedPath ? e.composedPath() : [e.target];
    const dans = (s) => { const x = this.el.querySelector(s); return Boolean(x) && chemin.includes(x); };
    if (this.state.langueOuverte && !dans('.langues')) this.setState({ langueOuverte: false });
    if (this.state.menuOuvert && !dans('#menu-mobile') && !dans('.menu-bouton') && !dans('.langues')) this.setState({ menuOuvert: false });
  }
  suivre() {
    if (!this.el) return;
    const haut = (id) => { const s = this.el.querySelector(id); return s ? s.getBoundingClientRect().top : Infinity; };
    const boite = this.el.getBoundingClientRect();
    const defile = boite.top < -64;
    const enBas = defile && boite.bottom <= window.innerHeight + 8 && haut('#contact') < Infinity;
    const seuil = Math.min(window.innerHeight * 0.4, 320);
    const ids = ['contact', 'questions', 'zone', 'tarifs', 'etapes', 'realisations', 'equipe', 'avis', 'services'];
    const section = !defile ? null : enBas ? 'contact' : ids.find((id) => haut('#' + id) <= seuil) ?? null;
    // La barre d'appel s'efface quand le grand bouton du contact est entièrement visible, et revient au pied de page.
    const appel = this.el.querySelector('#contact a[href^="tel:"]');
    const bas = window.innerHeight - 64;
    const auContact = Boolean(defile && appel) && appel.getBoundingClientRect().bottom <= bas && this.el.querySelector('#contact').getBoundingClientRect().bottom > bas;
    const e = this.state;
    if (defile !== e.defile || section !== e.section || auContact !== e.auContact) this.setState({ defile, section, auContact });
  }
  langue() { return this.state.lang || String(this.props.langue ?? 'FR').toLowerCase(); }
  choisir(l) {
    clearTimeout(this.attente);
    const bouton = this.el && this.el.querySelector('.langues button');
    if (bouton) bouton.focus({ preventScroll: true });
    if (l === this.langue()) { this.setState({ langueOuverte: false, fondu: false }); return; }
    const calme = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const poser = () => {
      const repere = this.repere();
      this.setState({ lang: l, fondu: false });
      requestAnimationFrame(() => this.recaler(repere));
    };
    this.setState({ langueOuverte: false, fondu: !calme });
    if (calme) poser(); else this.attente = setTimeout(poser, 150);
  }
  repere() {
    if (!this.el) return null;
    const s = Array.from(this.el.querySelectorAll('section, footer')).filter((x) => { const b = x.getBoundingClientRect(); return b.height && b.top <= 80; }).pop();
    return s ? { s, y: s.getBoundingClientRect().top } : null;
  }
  recaler(r) {
    if (!r) return;
    const ecart = r.s.getBoundingClientRect().top - r.y;
    if (Math.abs(ecart) < 1) return;
    let p = r.s.parentElement;
    while (p && !(p.scrollHeight > p.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(p).overflowY))) p = p.parentElement;
    (p || document.scrollingElement || document.documentElement).scrollTop += ecart;
  }
  appeler() {
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    const dire = (copie) => { clearTimeout(this.annonce); this.setState({ copie }); this.annonce = setTimeout(() => this.setState({ copie: null }), 4000); };
    const p = navigator.clipboard && navigator.clipboard.writeText('0493 01 02 03');
    if (p) p.then(() => dire('oui'), () => dire('non')); else dire('non');
  }
  communs() {
    const lang = this.langue();
    const { defile, section, menuOuvert, langueOuverte, copie, plis, auContact } = this.state;
    const blocs = ['etapes', 'tarifs', 'zone', 'questions'];
    const par = (ks, fn) => Object.fromEntries(ks.map((k) => [k, fn(k)]));
    const avec = this.props.contenu !== 'Sans emplacements';
    const hex = /^#[0-9a-f]{6}$/i.test(this.props.couleur ?? '') ? this.props.couleur : '#ff7a1a';
    const rvb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    const lum = rvb.map((c) => c / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((s, c, i) => s + c * [0.2126, 0.7152, 0.0722][i], 0);
    const clair = (lum + 0.05) / 0.0676 >= 1.05 / (lum + 0.05);
    const vers = clair ? 255 : 0;
    const couleurs = { action: hex, surAction: clair ? '#0a2540' : '#ffffff', survol: '#' + rvb.map((c) => Math.round((c + vers) / 2).toString(16).padStart(2, '0')).join('') };
    const police = "'" + (this.props.titres ?? 'Barlow Condensed') + "', 'Arial Narrow', sans-serif";
    const noms = {
      fr: { nomNav: 'Navigation principale', nomLangue: 'Langue : français' },
      nl: { nomNav: 'Hoofdnavigatie', nomLangue: 'Taal: Nederlands' },
      en: { nomNav: 'Main navigation', nomLangue: 'Language: English' }
    };
    const m = this.props.mobile ? 'Mobile' : '';
    return {
      ...couleurs, police, ...(noms[lang] || noms.fr),
      racine: (el) => { this.el = el; }, barreCachee: auContact ? 'oui' : 'non',
      theme: (this.props.theme ?? 'Clair') === 'Sombre' ? 'sombre' : 'clair',
      code: lang, fr: lang === 'fr', nl: lang === 'nl', en: lang === 'en',
      fondu: this.state.fondu ? 'oui' : 'non',
      hauteurBarre: defile ? '56px' : '72px', ombre: defile ? '0 4px 16px rgba(10,37,64,0.16)' : 'none',
      sur: Object.fromEntries(['services', 'realisations', 'tarifs', 'zone', 'questions', 'contact'].map((k) => [k, section === k])),
      avec, sans: !avec,
      langueOuverte,
      basculeLangue: () => this.setState({ langueOuverte: !langueOuverte, menuOuvert: false }),
      quitteLangue: (e) => { if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) this.setState({ langueOuverte: false }); },
      toucheLangue: (e) => { if (e.key === 'Escape' && langueOuverte) { this.setState({ langueOuverte: false }); e.currentTarget.querySelector('button').focus(); } },
      setFR: () => this.choisir('fr'), setNL: () => this.choisir('nl'), setEN: () => this.choisir('en'),
      menuOuvert, menuFerme: !menuOuvert,
      basculeMenu: () => this.setState({ menuOuvert: !menuOuvert, langueOuverte: false }),
      aller: par(['services', 'realisations', 'tarifs', 'zone', 'questions', 'contact'], (k) => () => this.setState({ menuOuvert: false, plis: { ...plis, [k]: true } })),
      pli: par(blocs, (k) => (plis[k] ? 'oui' : 'non')), deplie: par(blocs, (k) => Boolean(plis[k])),
      plier: par(blocs, (k) => () => this.setState({ plis: { ...plis, [k]: !plis[k] } })),
      toucheMenu: (e) => { if (e.key === 'Escape' && menuOuvert) { this.setState({ menuOuvert: false }); const b = e.currentTarget.querySelector('.menu-bouton'); if (b) b.focus(); } },
      copieOui: copie === 'oui', copieNon: copie === 'non', appeler: () => this.appeler(),
      accueil: '/fluxpro/' + location.search, lienConfidentialite: '/fluxpro/confidentialite.html' + location.search
    };
  }
  renderVals() {
    return this.communs();
  }
}
