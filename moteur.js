// Affiche une page à partir de son gabarit : textes {{…}}, conditions <sc-if>, événements. Sans dépendance.
'use strict';
class DCLogic {
  constructor(props) { this.props = props; this.state = {}; }
  setState(p) { this.state = { ...this.state, ...(typeof p === 'function' ? p(this.state) : p) }; if (this.rendre) this.rendre(); }
}
function monter(Classe, props, gabarit, hote, apres) {
  const page = new Classe(props);
  let vals = {};
  const lire = (chemin) => chemin.trim().split('.').reduce((o, k) => (o == null ? undefined : o[k]), vals);
  const seul = (s) => { const m = /^\{\{([^{}]*)\}\}$/.exec(s); return m && m[1]; };
  const texte = (s) => s.replace(/\{\{([^{}]*)\}\}/g, (_, c) => { const v = lire(c); return v == null ? '' : v; });
  const regles = (s) => Object.fromEntries(s.split(';').map((d) => { const i = d.indexOf(':'); return i < 0 ? null : [d.slice(0, i).trim(), d.slice(i + 1).trim()]; }).filter(Boolean));
  const refs = [];

  function condition(el) {
    const debut = document.createComment(''), fin = document.createComment(''), modele = document.createDocumentFragment(), chemin = seul(el.getAttribute('value'));
    modele.append(...el.childNodes); el.replaceWith(debut, fin);
    let maj = null;
    return () => {
      const vrai = Boolean(lire(chemin));
      if (vrai && !maj) { const copie = modele.cloneNode(true); maj = lier(copie); maj.forEach((f) => f()); fin.before(copie); }
      else if (vrai) maj.forEach((f) => f());
      else if (maj) { while (debut.nextSibling !== fin) debut.nextSibling.remove(); maj = null; }
    };
  }
  function attribut(el, nom, brut) {
    const chemin = seul(brut);
    if (/^on/.test(nom)) {
      el.removeAttribute(nom);
      const saisie = nom === 'onchange' && !/^(radio|checkbox|file)$/.test(el.type);
      el.addEventListener(nom === 'onblur' ? 'focusout' : saisie ? 'input' : nom.slice(2), (e) => { const f = lire(chemin); if (f) f(e); });
      return null;
    }
    if (nom === 'ref') { el.removeAttribute(nom); refs.push(() => lire(chemin)(el)); return null; }
    if (nom === 'checked' || nom === 'value') { el.removeAttribute(nom); return () => { const v = lire(chemin); if (el[nom] !== (nom === 'value' ? String(v) : v)) el[nom] = v; }; }
    let avant;
    if (nom === 'style') return () => {
      const s = texte(brut); if (s === avant) return;
      if (avant === undefined) el.setAttribute('style', s);
      else { const a = regles(avant), b = regles(s); for (const k in b) if (a[k] !== b[k]) el.style.setProperty(k, b[k]); }
      avant = s;
    };
    return () => {
      let v = chemin ? lire(chemin) : texte(brut); if (v === avant) return; avant = v;
      if (nom === 'disabled' || nom === 'open' || nom === 'hidden') { el[nom] = Boolean(v); if (!v) el.removeAttribute(nom); return; }
      if (nom.startsWith('aria-') && typeof v === 'boolean') v = String(v);
      if (v == null || v === false) el.removeAttribute(nom); else el.setAttribute(nom, v === true ? '' : v);
    };
  }
  function lier(noeud) {
    const maj = [];
    for (const n of [...noeud.childNodes]) {
      if (n.nodeType === 3) { if (n.data.includes('{{')) { const brut = n.data; maj.push(() => { const s = texte(brut); if (n.data !== s) n.data = s; }); } continue; }
      if (n.nodeType !== 1) continue;
      if (n.localName === 'sc-if') { maj.push(condition(n)); continue; }
      for (const a of [...n.attributes]) if (a.value.includes('{{')) { const f = attribut(n, a.name, a.value); if (f) maj.push(f); }
      maj.push(...lier(n));
    }
    return maj;
  }

  const copie = gabarit.content.cloneNode(true), maj = lier(copie);
  let encours = false, encore = false, pose = false;
  page.rendre = () => {
    if (encours) { encore = true; return; }
    encours = true;
    do {
      encore = false; vals = page.renderVals(); maj.forEach((f) => f());
      if (!pose) { pose = true; hote.append(copie); refs.forEach((f) => f()); if (page.componentDidMount) page.componentDidMount(); }
      else if (page.componentDidUpdate) page.componentDidUpdate();
      if (apres) apres(vals);
    } while (encore);
    encours = false;
  };
  page.rendre();
  return page;
}
