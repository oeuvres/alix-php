/* Alix Chronoterms: annual observations and an independent trend in SVG. */
(() => {
  'use strict';

  const NS = 'http://www.w3.org/2000/svg';
  const COLORS = ['#2869a8', '#b86b24', '#27805f', '#89559e', '#b64a58', '#777333'];
  const DEFAULTS = {measure: 'tokens', window: '5', peak: '20'};
  // Shared with alix-map.js: the same export preferences in both figures.
  const mounts = new WeakMap();
  const CAPTURE = {format: 'alix-map.capture-format', action: 'alix-map.capture-action',
    width: 'alix-map.capture-width', lang: 'alix-map.lang'};
  const MESSAGES = {
    en: {occ: 'occ.', ppm: 'ppm', measure: 'Measure', tokens: 'Occurrences', relative: 'Occurrences per million words', scores: 'Score',
      corpus: 'Corpus tokens',
      image: 'Image', capture: 'Export the image', settings: 'Image settings', format: 'Format',
      action: 'Action', copy: 'Copy', download: 'Download', language: 'Language', pngWidth: 'PNG width',
      close: 'Close', error: 'Unable to load chronology', noData: 'No data', unresolved: 'Unresolved',
      endpoint: 'Chronoterms endpoint not configured', figure: 'Lexical chronology',
      clipboard: 'Image clipboard unavailable. Choose Download.', exportError: 'Export failed.'},
    fr: {occ: 'occ.', ppm: 'ppm', measure: 'Mesure', tokens: 'Occurrences', relative: 'Occurrences par million de mots', scores: 'Score',
      corpus: 'Mots du corpus',
      image: 'Image', capture: 'Exporter l’image', settings: 'Paramètres de l’image', format: 'Format',
      action: 'Action', copy: 'Copier', download: 'Télécharger', language: 'Langue', pngWidth: 'Largeur PNG',
      close: 'Fermer', error: 'Chronologie indisponible', noData: 'Aucune donnée', unresolved: 'Non résolu',
      endpoint: 'Adresse de Chronoterms non configurée', figure: 'Chronologie lexicale',
      clipboard: 'Copie de l’image indisponible. Choisissez Téléchargement.', exportError: 'Export impossible.'}
  };

  function stored(key) {
    try { return localStorage.getItem(key); } catch { return null; }
  }
  function store(key, value) {
    try { localStorage.setItem(key, value); } catch { /* storage disabled */ }
  }
  function language(root) {
    const lang = stored(CAPTURE.lang) || root.closest('[lang]')?.lang || document.documentElement.lang || 'fr';
    const code = lang.toLowerCase().split('-')[0];
    return MESSAGES[code] ? code : 'fr';
  }
  function svgNode(parent, name, attributes = {}, text = null) {
    const node = document.createElementNS(NS, name);
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
    if (text !== null) node.textContent = text;
    if (parent) parent.append(node);
    return node;
  }
  function median(values) {
    if (!values.length) return null;
    const a = [...values].sort((a, b) => a - b);
    const i = Math.floor(a.length / 2);
    return a.length % 2 ? a[i] : (a[i - 1] + a[i]) / 2;
  }
  function neighborhood(values, i, radius) {
    return values.slice(Math.max(0, i - radius), i + radius + 1).filter(Number.isFinite);
  }
  function trendAt(values, i, radius) {
    let sum = 0, weight = 0, before = false, after = false;
    const sigma = Math.max(.5, radius / 2);
    for (let j = Math.max(0, i - radius); j <= Math.min(values.length - 1, i + radius); j++) {
      if (!Number.isFinite(values[j])) continue;
      const w = Math.exp(-.5 * ((j - i) / sigma) ** 2);
      sum += w * values[j]; weight += w;
      if (j < i) before = true;
      if (j > i) after = true;
    }
    // Missing years can support a helper curve only when bracketed locally.
    // They never acquire an observation or an artificial zero score.
    if (!Number.isFinite(values[i]) && !(before && after)) return null;
    if (Number.isFinite(values[i]) && !(before || after)) return null;
    return weight ? sum / weight : null;
  }
  function analyze(values, radius, threshold, neutral) {
    const finite = values.filter(Number.isFinite);
    const span = finite.length ? Math.max(neutral, ...finite) - Math.min(neutral, ...finite) : 0;
    return values.map((value, i) => {
      const trend = trendAt(values, i, radius);
      if (!Number.isFinite(value)) return {value: null, trend, peak: false};
      const background = median(neighborhood(values, i, radius));
      const amplitude = span > 0 ? 100 * (value - background) / span : 0;
      // A missing adjacent year is not a zero observation. Compare with the
      // nearest observed neighbor on each side inside the chosen window.
      const before = values.slice(Math.max(0, i - radius), i).filter(Number.isFinite).at(-1);
      const after = values.slice(i + 1, i + radius + 1).find(Number.isFinite);
      const maximum = Number.isFinite(before) && Number.isFinite(after) && value > before && value > after;
      return {value, trend, peak: maximum && amplitude > 0 && amplitude >= threshold};
    });
  }
  function roundedPath(points) {
    if (!points.length) return '';
    let path = `M${points[0][0]},${points[0][1]}`;
    for (let i = 1; i < points.length - 1; i++) {
      const p = points[i], q = points[i + 1];
      path += ` Q${p[0]},${p[1]} ${(p[0] + q[0]) / 2},${(p[1] + q[1]) / 2}`;
    }
    const last = points.at(-1);
    return path + ` L${last[0]},${last[1]}`;
  }
  // Axis limits follow the observations; tick spacing is independent.
  function niceAxis(minValue, maxValue, whole = false) {
    const span = maxValue - minValue;
    if (!(span > 0)) return {low: minValue === 0 ? 0 : minValue - 1, high: maxValue + 1, step: 1};
    const raw = span / 3;
    const power = 10 ** Math.floor(Math.log10(raw));
    const unit = raw / power;
    let step = (unit < Math.sqrt(2) ? 1 : unit < Math.sqrt(10) ? 2 : unit < Math.sqrt(50) ? 5 : 10) * power;
    if (whole) step = Math.max(1, step);
    const pad = span * .06;
    return {low: minValue === 0 ? 0 : minValue - pad, high: maxValue + pad, step};
  }
  function axisTicks({low, high, step}) {
    const ticks = [];
    const first = Math.ceil(low / step - 1e-9);
    const last = Math.floor(high / step + 1e-9);
    for (let i = first; i <= last; i++) ticks.push(i === 0 ? 0 : i * step);
    return ticks;
  }
  function snapshot(svg, width, height) {
    const clone = svg.cloneNode(true);
    clone.removeAttribute('style');
    clone.setAttribute('xmlns', NS);
    if (width) clone.setAttribute('width', width);
    if (height) clone.setAttribute('height', height);
    return new Blob([new XMLSerializer().serializeToString(clone)], {type: 'image/svg+xml'});
  }
  async function raster(svg, width, height) {
    const url = URL.createObjectURL(snapshot(svg, width, height));
    try {
      const image = new Image();
      await new Promise((resolve, reject) => {
        image.onload = resolve; image.onerror = reject; image.src = url;
      });
      const canvas = document.createElement('canvas');
      canvas.width = width; canvas.height = height;
      canvas.getContext('2d').drawImage(image, 0, 0, width, height);
      return await new Promise((resolve, reject) => canvas.toBlob(b => b ? resolve(b) : reject(new Error('PNG')), 'image/png'));
    } finally { URL.revokeObjectURL(url); }
  }
  function download(blob, filename) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a'); link.href = url; link.download = filename;
    document.body.append(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  async function pngWithText(blob, entries, lang) {
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const encoder = new TextEncoder();
    const chunks = entries.map(([keyword, text]) => {
      const data = [
        ...encoder.encode(keyword), 0, 0, 0,
        ...encoder.encode(lang), 0, 0,
        ...encoder.encode(text),
      ];
      const typed = [...encoder.encode("iTXt"), ...data];
      const chunk = new Uint8Array(12 + data.length);
      const view = new DataView(chunk.buffer);
      view.setUint32(0, data.length);
      chunk.set(typed, 4);
      view.setUint32(8 + data.length, crc32(typed));
      return chunk;
    });
    // Signature (8) + IHDR length, type, 13 data bytes, CRC.
    const ihdrEnd = 8 + 4 + 4 + 13 + 4;
    return new Blob([bytes.slice(0, ihdrEnd), ...chunks, bytes.slice(ihdrEnd)], { type: "image/png" });
  }

  /** CRC-32 of the PNG specification (ISO 3309), over bytes. */
  function crc32(bytes) {
    if (!crc32.table) {
      crc32.table = new Uint32Array(256);
      for (let n = 0; n < 256; n++) {
        let c = n;
        for (let k = 0; k < 8; k++) {
          c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
        }
        crc32.table[n] = c >>> 0;
      }
    }
    let crc = 0xffffffff;
    for (const byte of bytes) {
      crc = crc32.table[(crc ^ byte) & 0xff] ^ (crc >>> 8);
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  function mount(root, response) {
    const locale = language(root), msg = MESSAGES[locale];
    const integer = new Intl.NumberFormat(locale, {maximumFractionDigits: 0});
    const {meta = {}, data} = response;
    if (!data?.values?.length) { root.textContent = msg.noData; return; }
    mounts.get(root)?.abort();
    const lifetime = new AbortController();
    mounts.set(root, lifetime);
    root.replaceChildren();
    const unresolved = data.series.filter(s => !s.terms.length);
    const series = data.series.map((s, index) => ({...s, index})).filter(s => s.terms.length);
    const figure = document.createElement('div'); figure.className = 'chrono-figure';
    const controls = document.createElement('div');
    controls.className = 'chrono-controls';
    const params = new URLSearchParams(location.hash.slice(1));
    const requestedYear = params.has('year') ? Number(params.get('year')) : null;
    let selectedYear = data.values.includes(requestedYear) ? requestedYear : null;
    // Keep old permalink settings readable; no window/peak controls on the page.
    const windowSize = [3,5,7,9,11,15].includes(Number(params.get('window')))
      ? Number(params.get('window')) : Number(DEFAULTS.window);
    const p = params.get('peak');
    const threshold = p !== null && p !== '' && Number.isInteger(Number(p)) && Number(p) >= 0 && Number(p) <= 100
      ? Number(p) : Number(DEFAULTS.peak);
    const settings = {format: stored(CAPTURE.format) === 'png' ? 'png' : 'svg',
      action: stored(CAPTURE.action) === 'download' ? 'download' : 'copy',
      width: Math.min(3840, Math.max(480, Math.round((Number(stored(CAPTURE.width)) || 2000) / 40) * 40))};
    let svg;
    let updateSelection = () => {};
    let figureTitle = msg.figure;
    function select(parent, label, options, value, hint = '') {
      const wrapper = document.createElement('label');
      wrapper.style.cssText = 'display:inline-flex;align-items:center;gap:.3em';
      if (label) wrapper.append(label, ' ');
      const el = document.createElement('select');
      el.setAttribute('aria-label', label || msg.figure);
      if (hint) wrapper.title = hint;
      for (const [key, name] of options) el.add(new Option(name, key));
      el.value = options.some(([k]) => k === value) ? value : options[0][0];
      wrapper.append(el); parent.append(wrapper); return el;
    }
    const withBiblio = !root.hasAttribute('data-static') && !!document.getElementById('biblio');
    const measures = [['tokens',msg.occ],['relative',msg.ppm]];
    // Standalone chronology embeds may still use the score measure.
    if (!withBiblio) measures.push(['scores',msg.scores]);
    const measure = select(controls, '', measures, params.get('measure') || DEFAULTS.measure);
    measure.setAttribute('aria-label', msg.measure);
    const graph = document.createElement('div'); graph.className = 'chrono-graph';
    graph.append(controls,figure); root.append(graph);
    function button(glyph, label) {
      const el = document.createElement('button'); el.type = 'button'; el.textContent = glyph;
      el.title = label; el.setAttribute('aria-label',label); return el;
    }
    const gear = button('⚙', msg.settings), camera = button('📷', msg.capture);
    const tools = document.createElement('div'); tools.className = 'chrono-export';
    tools.append(camera,gear); graph.append(tools);
    const panel = document.createElement('div'); panel.hidden = true;
    panel.className = 'chrono-settings';
    const panelRow = document.createElement('div'); panelRow.style.cssText = 'display:flex;flex-wrap:wrap;align-items:center;gap:.6em 1em';
    panel.append(panelRow); root.append(panel);
    const format = select(panelRow,msg.format,[['svg','SVG'],['png','PNG']],settings.format);
    const action = select(panelRow,msg.action,[['copy',msg.copy],['download',msg.download]],settings.action);
    const lang = select(panelRow,msg.language,[['fr','FR'],['en','EN']],locale);
    const widthLabel = document.createElement('label'); widthLabel.append(msg.pngWidth,' ');
    const width = document.createElement('input'); width.type = 'range'; width.min = '480'; width.max = '3840'; width.step = '40'; width.value = settings.width;
    const size = document.createElement('output'); widthLabel.append(width,' ',size); panelRow.append(widthLabel);
    const close = button('×',msg.close); panelRow.append(close);
    const status = document.createElement('small'); status.setAttribute('role','status'); panel.append(status);
    if (unresolved.length) {
      const note = document.createElement('small'); note.textContent = `${msg.unresolved}: ${unresolved.map(s=>s.label).join(', ')}`; root.append(note);
    }
    function updateCapture() {
      const h = svg ? Math.round(settings.width * svg.viewBox.baseVal.height / svg.viewBox.baseVal.width) : 0;
      width.disabled = settings.format !== 'png'; size.textContent = h ? `${settings.width} × ${h}` : '';
      camera.title = `${msg[settings.action]} ${settings.format.toUpperCase()}${settings.format==='png' ? ` (${settings.width} px)` : ''}`;
      camera.setAttribute('aria-label',camera.title);
    }
    format.addEventListener('change',()=>{settings.format=format.value;store(CAPTURE.format,format.value);updateCapture();});
    action.addEventListener('change',()=>{settings.action=action.value;store(CAPTURE.action,action.value);updateCapture();});
    width.addEventListener('input',()=>{settings.width=Number(width.value);store(CAPTURE.width,width.value);updateCapture();});
    lang.addEventListener('change',()=>{store(CAPTURE.lang,lang.value);mount(root,response);});
    gear.setAttribute('aria-expanded','false');
    function showSettings(show) {
      panel.hidden = !show; gear.setAttribute('aria-expanded', String(show));
    }
    gear.addEventListener('click',()=>showSettings(panel.hidden));
    close.addEventListener('click',()=>showSettings(false));
    function viewHash() {
      const hash = new URLSearchParams();
      for (const [key,value] of Object.entries({measure:measure.value,window:String(windowSize),peak:String(threshold)}))
        if (value !== DEFAULTS[key]) hash.set(key,value);
      if (selectedYear !== null) hash.set('year', selectedYear);
      return hash.toString();
    }
    function pageUrl() {
      const url = new URL(location.href);
      if (!root.hasAttribute('data-static')) {
        for (const [key,value] of Object.entries(meta.params || {})) {
          if (value === null || value === '' || value === 'NaN') continue;
          url.searchParams.delete(key);
          for (const v of Array.isArray(value)?value:[value]) url.searchParams.append(key,String(v));
        }
      }
      url.hash = viewHash(); return url.href;
    }
    function draw() {
      figure.replaceChildren(); svg=null;
      const radius = (windowSize-1)/2;
      const limit = threshold;
      const kind=measure.value;
      const neutral=kind==='scores'?(meta.scoreNeutral??0):0;
      const rows=series.map(s=>analyze(data.values.map((_,i)=>{
        if (!data.docs[i] || !data.tokens[i]) return null;
        if (kind==='relative') return data.tokens[i] > 0 ? 1e6 * s.tokens[i] / data.tokens[i] : null;
        return s[kind]?.[i]??null;
      }),radius,limit,neutral));
      const observed=rows.flat().map(d=>d.value).filter(Number.isFinite);
      const bounds=niceAxis(Math.min(neutral,...observed), Math.max(neutral,...observed), kind==='tokens');
      const {low, high, step}=bounds;
      const fmt=new Intl.NumberFormat(locale,{maximumFractionDigits:Math.min(16,Math.max(0,-Math.floor(Math.log10(step)+1e-9)))});
      const W=960,left=79,right=94,plotH=310,plotW=W-left-right;
      const first=data.values[0],last=data.values.at(-1),yearWidth=plotW/Math.max(1,last-first+1);
      const x=t=>left+(t-first+.5)*yearWidth;
      const paint=j=>color(series[j].index);
      const corpus=meta.corpus||'';
      figureTitle=[corpus,...series.map(s=>s.label)].filter(Boolean).join(' · ')||msg.figure;
      // Header is part of the export; wrap complete legend entries as needed.
      const ctx=document.createElement('canvas').getContext('2d'); ctx.font='15px Arial';
      const legend=[]; let lx=left,ly=24;
      if(corpus){lx+=ctx.measureText(corpus).width+23;}
      series.forEach((s,j)=>{
        const width=ctx.measureText(s.label).width+26;
        if(lx+width>W-right&&lx!==left){lx=left;ly+=22;}
        legend.push({x:lx,y:ly,label:s.label,j,width});lx+=width+12;
      });
      const top=ly+18,H=top+plotH+35,bottom=top+plotH;
      const y=v=>top+(high-v)*plotH/(high-low);
      const popBounds = niceAxis(0, Math.max(0,...data.tokens), true);
      const popMax = popBounds.high;
      const yp=v=>bottom-v*plotH/popMax;
      svg=svgNode(figure,'svg',{width:W,height:H,viewBox:`0 0 ${W} ${H}`,lang:locale,
        role:window.AlixInspect?'group':'img','font-family':'Arial, Helvetica, sans-serif','font-size':12,fill:'#242424'});
      svg.style.cssText='display:block;width:100%;height:auto';
      svgNode(svg,'title',{},figureTitle);
      const metadata = {meta,data,source:pageUrl(),visualization:{measure:kind,window:windowSize,trend:'gaussian',peakMethod:'relative excess over local median',threshold:limit,relativePopulation:'exact annual token population',missingTrend:'locally bracketed missing years only'}};
      const metadataNode=svgNode(svg,'metadata',{},JSON.stringify(metadata));
      svgNode(svg,'rect',{width:W,height:H,fill:'#fff'});
      if(corpus)svgNode(svg,'text',{x:left,y:24,'font-size':15,'font-weight':600},corpus);
      legend.forEach(item=>{
        const focus=series[item.j], value=window.AlixInspect?.focus(focus.terms);
        const interactive=!!window.AlixInspect;
        const entry=svgNode(svg,'g',interactive?{class:'chrono-focus',tabindex:0,role:'button','aria-label':item.label,
          'aria-pressed':String(window.AlixInspect.active()?.value===value)}:{});
        if(interactive){
          svgNode(entry,'rect',{class:'chrono-focus-bg',x:item.x-3,y:item.y-17,
            width:item.width,height:23,rx:4,fill:paint(item.j),'fill-opacity':0,stroke:paint(item.j),'stroke-opacity':0});
          const inspect=()=>window.AlixInspect.inspect(value,paint(item.j),focus.label);
          entry.addEventListener('click',inspect);
          entry.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();inspect();}});
          entry.dataset.query=value;
        }
        svgNode(entry,'circle',{cx:item.x+5,cy:item.y-5,r:4.5,fill:paint(item.j)});
        svgNode(entry,'text',{x:item.x+16,y:item.y,'font-size':15},item.label);
      });
      // Light, contiguous corpus bars remain behind the lexical series.
      const population=svgNode(svg,'g',{class:'corpus-population'});
      data.values.forEach((year,i)=>{
        if(data.tokens[i]<=0)return;
        const py=yp(data.tokens[i]);
        const bar=svgNode(population,'rect',{x:x(year)-yearWidth/2,y:py,width:yearWidth,height:bottom-py,fill:'#f0f0f0','shape-rendering':'crispEdges',class:'corpus-bar'});
        svgNode(bar,'title',{},`${year}. ${msg.corpus} (${integer.format(data.tokens[i])})`);
      });
      const selection=svgNode(svg,'g',{'pointer-events':'none',class:'chrono-selection'});
      updateSelection=()=>{
        selection.replaceChildren();
        if (selectedYear !== null) {
          const sx=x(selectedYear)-yearWidth/2;
          svgNode(selection,'rect',{x:sx,y:top,width:yearWidth,height:plotH,fill:'#728a9b','fill-opacity':.22});
          svgNode(selection,'line',{x1:x(selectedYear),x2:x(selectedYear),y1:top,y2:bottom,stroke:'#728a9b','stroke-dasharray':'3 3'});
        }
        metadata.source=pageUrl();
        metadataNode.textContent=JSON.stringify(metadata);
      };
      updateSelection();
      const axis=svgNode(svg,'g');
      svgNode(axis,'text',{transform:`translate(15 ${top+plotH/2}) rotate(-90)`,'text-anchor':'middle','font-size':13},msg[kind]);
      svgNode(axis,'text',{transform:`translate(${W-12} ${top+plotH/2}) rotate(90)`,'text-anchor':'middle','font-size':13,fill:'#666'},msg.corpus);
      for(const tick of axisTicks(bounds)){
        svgNode(axis,'line',{x1:left,x2:W-right,y1:y(tick),y2:y(tick),stroke:'#ededed'});
        svgNode(axis,'text',{x:left-8,y:y(tick)+4,'text-anchor':'end'},fmt.format(tick));
      }
      for(const tick of axisTicks(popBounds)){
        svgNode(axis,'text',{x:W-right+8,y:yp(tick)+4,fill:'#666'},integer.format(tick));
      }
      if(kind==='scores')svgNode(axis,'line',{x1:left,x2:W-right,y1:y(neutral),y2:y(neutral),stroke:'#aaa'});
      for(let t=Math.ceil(first/5)*5;t<=last;t+=5){
        svgNode(axis,'line',{x1:x(t),x2:x(t),y1:top,y2:bottom+4,stroke:'#c8c8c8','stroke-width':.8});
        svgNode(axis,'text',{x:x(t),y:bottom+19,'text-anchor':'middle'},String(t));
      }
      const dots=[];
      rows.forEach((row,j)=>{
        const color=paint(j);let points=[];
        function flush(){
          if(points.length>1)svgNode(svg,'path',{d:roundedPath(points),fill:'none',stroke:color,'stroke-width':10,'stroke-opacity':.18,'stroke-linecap':'round','stroke-linejoin':'round',class:'trend'});
          points=[];
        }
        row.forEach((d,i)=>{
          if(Number.isFinite(d.trend))points.push([x(data.values[i]),y(d.trend)]);else flush();
          if(Number.isFinite(d.value))dots.push({d,i,j,color,r:d.peak?5:3.1});
        });flush();
      });
      for(const {d,i,color} of dots){
        if(!d.peak||!Number.isFinite(d.trend)||d.value<=d.trend)continue;
        const px=x(data.values[i]),py=y(d.value),base=y(d.trend),w=yearWidth*.42;
        svgNode(svg,'path',{d:`M${px-w},${base} Q${px-w*.38},${base} ${px},${py} Q${px+w*.38},${base} ${px+w},${base} Z`,fill:color,'fill-opacity':.24,class:'peak'});
      }
      const groups=new Map();
      for(const dot of dots){const key=`${dot.i}:${dot.d.value}`;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(dot);}
      for(const group of groups.values()){
        group.sort((a,b)=>b.r-a.r||a.j-b.j);
        group.forEach(({d,i,j,color,r},k)=>{
          const circle=svgNode(svg,'circle',{cx:x(data.values[i]),cy:y(d.value),r:k?Math.max(1.2,Math.min(r,group[0].r-k*1.05)):r,fill:color,'fill-opacity':d.peak?1:.77,stroke:'#fff','stroke-width':.45,class:'observation'});
          svgNode(circle,'title',{},`${data.values[i]}. ${series[j].label} (${series[j].tokens[i]})`);
        });
      }
      // Use SVG coordinates, so the whole year strip works at every responsive size.
      function yearAt(event) {
        const matrix = svg.getScreenCTM();
        if (!matrix) return null;
        const p = new DOMPoint(event.clientX,event.clientY).matrixTransform(matrix.inverse());
        if (p.x < left || p.x >= W-right || p.y < top || p.y > bottom+24) return null;
        const year = first+Math.floor((p.x-left)/yearWidth);
        return data.values.includes(year) ? year : null;
      }
      if (withBiblio) {
        svg.addEventListener('pointermove',event=>{svg.style.cursor=yearAt(event)===null?'':'pointer';});
        svg.addEventListener('click',event=>{
          const year=yearAt(event);
          if(year!==null) setYear(selectedYear===year?null:year);
        });
      }
      updateCapture();
    }
    function publish() {
      root.dispatchEvent(new CustomEvent('alix:chrono',{
        bubbles:true,detail:{year:selectedYear,years:data.values,measure:measure.value,locale,colors:data.series.map((_,i)=>color(i))}
      }));
    }
    function updateUrl(){
      const url=new URL(location.href);url.hash=viewHash();history.replaceState(null,'',url);
    }
    function redraw(){
      updateUrl();draw();publish();
    }
    function setYear(year) {
      if (year !== null && !data.values.includes(year)) return;
      if (year === selectedYear) return;
      selectedYear=year; updateUrl(); updateSelection(); publish();
    }
    root.addEventListener('alix:year',event=>setYear(event.detail.year),{signal:lifetime.signal});
    measure.addEventListener('change',redraw);
    camera.addEventListener('click',async()=>{
      if(!svg)return;
      camera.disabled=true;camera.textContent='…';status.textContent='';
      try{
        const isSvg=settings.format==='svg',w=settings.width,h=Math.round(w*svg.viewBox.baseVal.height/svg.viewBox.baseVal.width);
        const blobPromise=isSvg?Promise.resolve(snapshot(svg)):raster(svg,w,h).then(blob=>pngWithText(blob,[['Title',figureTitle],['Source',pageUrl()],['Creation Time',new Date().toUTCString()],['Software','Alix']],locale));
        if(settings.action==='download'){
          const filename=figureTitle.replace(/[^\p{L}\p{N}._-]+/gu,'-');download(await blobPromise,`alix-chrono-${filename}.${settings.format}`);
        }else{
          const type=isSvg?'image/svg+xml':'image/png';
          if(!window.isSecureContext||!navigator.clipboard?.write||typeof ClipboardItem==='undefined'||(ClipboardItem.supports&&!ClipboardItem.supports(type))){await blobPromise;throw new Error(msg.clipboard);}
          await navigator.clipboard.write([new ClipboardItem({[type]:blobPromise})]);
        }
        camera.textContent='✓';
      }catch(error){console.error(error);status.textContent=error.message||msg.exportError;showSettings(true);camera.textContent='!';}
      finally{camera.disabled=false;setTimeout(()=>{camera.textContent='📷';},900);}
    });
    document.addEventListener('alix:inspect',event=>{
      for(const entry of svg?.querySelectorAll('.chrono-focus') || []){
        entry.setAttribute('aria-pressed',String(entry.dataset.query===event.detail?.value));
      }
    },{signal:lifetime.signal});
    draw(); publish();
    if (window.AlixInspect) window.AlixInspect.setFocuses(data.series.map((s,i)=>s.terms.length?{
      value:window.AlixInspect.focus(s.terms), label:s.label, color:color(i)
    }:null));
  }
  function color(index) { return COLORS[index % COLORS.length]; }
  async function load(root,endpoint){
    const msg=MESSAGES[language(root)];
    if(!endpoint){root.textContent=msg.endpoint;return;}
    try{
      const url=new URL(endpoint,document.baseURI);url.search=location.search;
      const res=await fetch(url,{credentials:'same-origin'});
      if(!res.ok)throw new Error(String(res.status));mount(root,await res.json());
    }catch(error){root.textContent=msg.error;console.error(error);}
  }
  window.AlixChrono={mount,load};
  const root=document.getElementById('chronoterms');
  if(root&&!root.hasAttribute('data-static')){
    const base=window.ALIX_BASE||(typeof ALIX_BASE==='string'?ALIX_BASE:'');
    load(root,root.dataset.endpoint||(base?`${base.replace(/\/+$/,'')}/chronoterms.json`:''));
  }
})();
