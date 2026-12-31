/* Alix bibliography: one row per indexed document, one column per focus. */
(() => {
  'use strict';

  const root = document.getElementById('biblio');
  const chrono = document.getElementById('chronoterms');
  if (!root || !chrono) return;

  const ROWS = 20;
  const DATED_ROWS = 2000;
  const MESSAGES = {
    fr: {all:'Tout le corpus', year:'Année', byline:'Auteur', title:'Texte',
      words:'Mots', texts:'textes', total:'Total des occurrences', loading:'Chargement…',
      empty:'Aucun texte', error:'Bibliographie indisponible', first:'Première page', prev:'Page précédente',
      next:'Page suivante', last:'Dernière page', sort:'Trier cette page', measure:'Occurrences',
      ppm:'Occurrences par million de mots', scale:'Couleur relative au maximum de chaque colonne sur cette page'},
    en: {all:'Whole corpus', year:'Year', byline:'Author', title:'Text',
      words:'Words', texts:'texts', total:'Total occurrences', loading:'Loading…',
      empty:'No documents', error:'Bibliography unavailable', first:'First page', prev:'Previous page',
      next:'Next page', last:'Last page', sort:'Sort this page', measure:'Occurrences',
      ppm:'Occurrences per million words', scale:'Color relative to each column maximum on this page'}
  };

  let state, data, request, sort = null;
  let error = false, loading = false;
  const header = element(root,'div','biblio-heading');
  const yearSelect = element(header,'select','biblio-year');
  const status = element(header,'span','biblio-status');
  status.setAttribute('role','status');
  const wrap = element(root,'div','biblio-scroll');
  const pager = element(root,'footer','biblio-pager');
  pager.hidden = true;

  function element(parent, tag, className = '', text = null) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== null) node.textContent = text;
    if (parent) parent.append(node);
    return node;
  }

  // Bibliographic fields contain intentional inline typography, including em
  // inside em. Copy the permitted elements, never executable attributes.
  function typography(parent, html) {
    const template = document.createElement('template');
    template.innerHTML = String(html ?? '');
    const allowed = new Set(['EM','I','B','STRONG','SPAN','CITE','SUP','SUB','SMALL','ABBR','BR']);
    function copy(target, source) {
      for (const child of source.childNodes) {
        if (child.nodeType === Node.TEXT_NODE) target.append(child.textContent);
        else if (child.nodeType === Node.ELEMENT_NODE) {
          if (['SCRIPT','STYLE','TEMPLATE','IFRAME','OBJECT','SVG','MATH'].includes(child.tagName)) continue;
          if (allowed.has(child.tagName)) {
            const node = document.createElement(child.tagName.toLowerCase());
            const classes = (child.getAttribute('class') || '').split(/\s+/)
              .filter(name=>['title','chapter-title','byline','year','smallcaps'].includes(name));
            if (classes.length) node.className = classes.join(' ');
            if (child.tagName==='ABBR' && child.hasAttribute('title')) node.title=child.getAttribute('title');
            target.append(node); copy(node, child);
          }
          else copy(target, child);
        }
      }
    }
    copy(parent, template.content);
  }

  function url(year, offset) {
    const base = window.ALIX_BASE || '';
    const endpoint = root.dataset.endpoint || (base ? base.replace(/\/+$/, '')+'/biblio.json' : '');
    if (!endpoint) throw new Error('Biblio endpoint not configured');
    const u = new URL(endpoint, document.baseURI);
    u.search = location.search;
    u.searchParams.delete('start');
    u.searchParams.delete('end');
    if (year !== null) {
      u.searchParams.set('start', year);
      u.searchParams.set('end', year);
    }
    u.searchParams.set('rows', year === null ? ROWS : DATED_ROWS);
    u.searchParams.set('from', offset);
    return u;
  }

  function value(row, index) {
    const count = row.counts[index] ?? 0;
    return state.measure === 'relative' ? (row.tokens > 0 ? 1e6*count/row.tokens : null) : count;
  }

  function reference(cell, row, query) {
    const link = element(cell, 'a', 'biblio-reference');
    if (typeof window.ALIX_DOCUMENT_URL === 'function' && row.id) {
      const url = new URL(window.ALIX_DOCUMENT_URL(row.id), document.baseURI);
      if (query) url.searchParams.set('q', query);
      link.href = url.href;
    }
    if (row.booktitle) {
      const book = element(link, 'em', 'biblio-book');
      typography(book,row.booktitle);
      if (row.title && row.title.trim() !== row.booktitle.trim()) {
        link.append(' — '); typography(link,row.title);
      }
    }
    else if (row.title) typography(link,row.title);
    else if (row.docline) typography(link,row.docline);
    else link.textContent = row.id ?? '';
  }

  function render() {
    if (!state) return;
    const msg = MESSAGES[state.locale] || MESSAGES.fr;
    root.lang = state.locale;
    const int = new Intl.NumberFormat(state.locale,{maximumFractionDigits:0});
    const fmt = new Intl.NumberFormat(state.locale,{maximumFractionDigits:state.measure==='relative'?1:0});
    yearSelect.replaceChildren(new Option(msg.all,''));
    for (const year of state.years) yearSelect.add(new Option(String(year),String(year)));
    yearSelect.value = state.year === null ? '' : String(state.year);
    yearSelect.setAttribute('aria-label',msg.year);

    root.setAttribute('aria-busy',String(loading));
    if (loading) {
      status.textContent=msg.loading;
      wrap.inert=true; pager.inert=true;
      return;
    }
    wrap.inert=false; pager.inert=false;
    wrap.replaceChildren();
    pager.replaceChildren();
    pager.hidden = true;
    if (error || !data) {
      status.textContent = error ? msg.error : '';
      return;
    }
    status.textContent = `${int.format(data.totalRows)} ${msg.texts}`;
    if (!data.rows.length) { element(wrap,'p','biblio-empty',msg.empty); return; }

    const series = data.series;
    const query = window.AlixQuery.focus(series.flatMap(s => s.terms || []));
    const rows = [...data.rows];
    if (sort) {
      const key = row => sort.index === -1 ? (row.year ?? Infinity) : (value(row,sort.index) ?? -Infinity);
      rows.sort((a,b)=>(key(a)-key(b))*sort.direction);
    }
    const maxima = series.map((_,i)=>Math.max(0,...rows.map(row=>value(row,i)??0)));
    const hasByline = rows.some(row=>row.byline);
    const table = element(wrap,'table','biblio-table');
    table.setAttribute('aria-label',state.measure==='relative'?msg.ppm:msg.measure);
    const head = element(element(table,'thead'),'tr');
    function heading(label, className, index = null) {
      const th = element(head,'th',className);
      th.scope = 'col';
      if (index === null) { th.textContent=label; return th; }
      const button = element(th,'button','biblio-sort',label);
      button.type='button'; button.title=msg.sort;
      if (sort?.index===index) th.setAttribute('aria-sort',sort.direction===1?'ascending':'descending');
      button.addEventListener('click',()=>{
        sort={index,direction:sort?.index===index?-sort.direction:(index===-1?1:-1)};
        render();
        wrap.querySelectorAll('.biblio-sort')[index===-1?0:index+1]?.focus();
      });
      return th;
    }
    heading(msg.year,'biblio-date',-1);
    if (hasByline) heading(msg.byline,'biblio-author');
    heading(msg.title,'biblio-title');
    series.forEach((s,i)=>{
      const th=heading(s.label,'biblio-num',i);
      th.style.borderBottomColor=state.colors[i] || 'currentColor';
      th.title=msg.scale;
    });
    const body=element(table,'tbody');
    for (const row of rows) {
      const tr=element(body,'tr');
      if (row.bookid) tr.dataset.bookid=row.bookid;
      element(tr,'td','biblio-date',row.year === null ? '—' : String(row.year));
      if (hasByline) typography(element(tr,'td','biblio-author'),row.byline);
      reference(element(tr,'td','biblio-title'),row,query);
      series.forEach((_,i)=>{
        const v=value(row,i);
        const td=element(tr,'td','biblio-num',v===null||v===0?'—':fmt.format(v));
        const count=row.counts[i]??0;
        const ppm=row.tokens>0?1e6*count/row.tokens:null;
        td.title=`${int.format(count)} ${msg.measure.toLowerCase()} · ${int.format(row.tokens)} ${msg.words.toLowerCase()}${ppm===null?'':` · ${fmt.format(ppm)} ppm`}`;
        if (v>0 && maxima[i]>0 && state.colors[i]) {
          td.style.setProperty('--focus-color',state.colors[i]);
          td.style.setProperty('--focus-strength',`${8+52*v/maxima[i]}%`);
          td.classList.add('biblio-heat');
        }
      });
    }
    if (series.length) {
      const foot=element(element(table,'tfoot'),'tr');
      const label=element(foot,'th','',msg.total);
      label.scope='row'; label.colSpan=hasByline?3:2;
      for (const count of data.totals) element(foot,'td','biblio-num',int.format(count));
    }
    if (data.from===0 && data.rows.length>=data.totalRows) return;
    pager.hidden = false;
    pager.dataset.unit = 'docs';
    const bar = element(pager,'div','results-bar');
    const count = element(bar,'p','results-count');
    element(count,'span','range',`${int.format(data.from+1)}–${int.format(data.from+data.rows.length)}`);
    count.append(' / ');
    element(count,'span','total',int.format(data.totalRows));
    const nav = element(bar,'nav','pagination');
    nav.setAttribute('aria-label','Pagination');
    const rowsPerPage = state.year===null?ROWS:DATED_ROWS;
    const last = Math.floor((data.totalRows-1)/rowsPerPage)*rowsPerPage;
    function page(name, glyph, offset, disabled) {
      const button = element(nav,'button','',glyph);
      button.type='button'; button.dataset.page=name;
      button.title=msg[name]; button.setAttribute('aria-label',msg[name]);
      button.disabled=disabled;
      button.addEventListener('click',()=>load(offset));
    }
    page('first','│◁',0,data.from===0);
    page('prev','‹',Math.max(0,data.from-rowsPerPage),data.from===0);
    element(nav,'span','current-page',`${int.format(Math.floor(data.from/rowsPerPage)+1)} / ${int.format(last/rowsPerPage+1)}`);
    page('next','›',data.next,data.next===null);
    page('last','▷│',last,data.next===null);
  }

  async function load(offset = 0) {
    request?.abort();
    const controller=new AbortController();
    request=controller;
    loading=true; error=false; render();
    try {
      const response=await fetch(url(state.year,offset),{credentials:'same-origin',signal:controller.signal});
      if (!response.ok) throw new Error(String(response.status));
      const json=await response.json();
      if (controller.signal.aborted) return;
      if (!json.data?.rows) throw new Error('Invalid bibliography');
      data=json.data;
    }
    catch (e) {
      if (controller.signal.aborted) return;
      error=true; console.error(e);
    }
    finally {
      if (!controller.signal.aborted) { loading=false; render(); }
    }
  }

  yearSelect.addEventListener('change',()=>{
    chrono.dispatchEvent(new CustomEvent('alix:year',{detail:{year:yearSelect.value===''?null:Number(yearSelect.value)}}));
  });

  // A measure/language change only redraws the table; a date change fetches.
  document.addEventListener('alix:chrono',event=>{
    if (event.target!==chrono) return;
    const changed=!state || state.year!==event.detail.year;
    state=event.detail;
    if (changed) { sort=null; load(); }
    else render();
  });
})();
