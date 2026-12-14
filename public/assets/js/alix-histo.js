/**
 * AlixHisto — adaptive SVG histogram.
 *
 * SVG structure:
 *   svg.alix-histo (outer)
 *     g.ygrid      — three horizontal reference lines (top/middle/bottom)
 *     g.xgrid      — vertical ticks (step1 prominent, step2 lighter)
 *     g.curtains   — left and right grey overlays masking out-of-range
 *                    (pointer-events: none, behind bars)
 *     g.bars       — one rect per integer in [min, max]
 *     g.handles    — start and end handle rects (CSS provides their width)
 *     g.xaxis      — numeric labels at step1 positions
 *
 * Plot margins:
 *   - The bars area is inset by handleWidth on each side.
 *
 * Handle positioning (asymmetric):
 *   - Start handle's RIGHT edge at valueToX(start).
 *   - End handle's LEFT edge at valueToX(end + 1).
 *
 * Range state:
 *   - The bound start/end inputs are the canonical source of truth.
 *   - setRange(s, e) updates state, repositions handles, redraws
 *     curtains, writes inputs silently. The "updating" guard prevents
 *     re-entry via the input change listener.
 *   - User input on the inputs (typing/paste/Enter) triggers setRange.
 *
 * Click-to-move:
 *   - Click an actual bar at value V: select the single-year range
 *     [V, V]. Click the same bar again to restore the previous range.
 *   - Click empty plot area at value V:
 *     - V &lt; rangeStart: extend left, setRange(V, end).
 *     - V &gt; rangeEnd:   extend right, setRange(start, V).
 *     - rangeStart &le; V &le; rangeEnd: shrink whichever handle is
 *       nearer to V. Click in exactly the middle defers to the right
 *       handle (arbitrary tiebreak).
 *
 * Steps 1–6 of the build:
 *   - 1–3: SVG structure, ticks, guides, bars at zero height.
 *   - 4: setData(maxHeight, rows) renders bar heights from data.
 *   - 5: setRange(start, end) moves handles, writes inputs.
 *   - 6: input change events drive setRange; bar clicks toggle a
 *     single-year range; empty-plot clicks move handles; curtains
 *     overlay out-of-range area.
 *   - 7+: drag handles, hover labels.
 *
 * Debug hooks:
 *   - histo.debug returns counters {layout, setData, setRange,
 *     setBarRatio, click}.
 *   - CustomEvents on the SVG: histo:layout, histo:setdata,
 *     histo:setrange, histo:click. Listeners can log timing/payload.
 */
export class AlixHisto {
    static #LABEL_AREA = 18;
    static #TICK_OVERSHOOT = 4;
    static #SVG_NS = "http://www.w3.org/2000/svg";
    static #MIN_BAR_PX = 5;

    #bars;
    /** The &lt;g class="bars"&gt; group, so setCol() can update its class. */
    #barsGroup;
    /** Previous range saved while an actual bar is selected as one year. */
    #barRestore = null;
    #counters = { layout: 0, setData: 0, setRange: 0, setBarRatio: 0, click: 0, drag: 0 };
    #curtainLeft;
    #curtainRight;
    #endHandle;
    #endInput;
    #handleWidth;
    #labels;
    #max;
    #min;
    #rangeEnd;
    #range;
    #rangeStart;
    #startHandle;
    #startInput;
    #step1;
    #step1Lines;
    #step2;
    #step2Lines;
    #svg;
    /** HTML &lt;div&gt; floating above the SVG, showing per-bar hover info. */
    #tooltip;
    #updating = false;
    /** Active drag: "start", "end", or null. */
    #drag = null;
    /** Set true on pointerup; consumed by the next click event to suppress it. */
    #dragJustEnded = false;
    #ygridLines;

    /**
     * Builds the static skeleton, wires input change and click listeners,
     * sets initial range to [min, max], installs a ResizeObserver.
     *
     * @param {SVGSVGElement} svg
     * @param {HTMLInputElement} startInput
     * @param {HTMLInputElement} endInput
     * @param {{min:number, max:number, step1:number, step2:number}} scale
     */
    constructor(svg, startInput, endInput, scale) {
        if (!svg || svg.namespaceURI !== AlixHisto.#SVG_NS) {
            throw new Error("AlixHisto: first argument must be an SVG element.");
        }
        if (!startInput || !endInput) {
            throw new Error("AlixHisto: startInput and endInput are required.");
        }
        if (!scale || typeof scale.min !== "number" || typeof scale.max !== "number"
            || typeof scale.step1 !== "number" || typeof scale.step2 !== "number") {
            throw new Error("AlixHisto: scale must be { min, max, step1, step2 } of numbers.");
        }
        if (scale.max < scale.min) {
            throw new Error(`AlixHisto: scale.max (${scale.max}) < scale.min (${scale.min}).`);
        }

        this.#svg = svg;
        this.#startInput = startInput;
        this.#endInput = endInput;
        this.#min = scale.min;
        this.#max = scale.max;
        this.#range = scale.max - scale.min + 1;
        this.#step1 = scale.step1;
        this.#step2 = scale.step2;
        this.#rangeStart = scale.min;
        this.#rangeEnd = scale.max;

        this.#initSvg();
        this.#handleWidth = this.#readHandleWidth();
        this.#buildElements();
        this.#layout();
        this.#writeInputs();
        this.#wireInputs();
        this.#wireClicks();
        this.#wireDrag();
        this.#wireHover();

        new ResizeObserver(() => this.#layout()).observe(this.#svg);
    }

    /**
     * Read-only counters object for diagnostics.
     */
    get debug() { return this.#counters; }

    /**
     * Inclusive maximum value of the scale.
     */
    get max() { return this.#max; }

    /**
     * Inclusive minimum value of the scale.
     */
    get min() { return this.#min; }

    /**
     * Number of bins.
     */
    get range() { return this.#range; }

    /**
     * Current end value of the range.
     */
    get rangeEnd() { return this.#rangeEnd; }

    /**
     * Current start value of the range.
     */
    get rangeStart() { return this.#rangeStart; }

    /**
     * Zeros the debug counters.
     */
    resetDebug() {
        for (const k of Object.keys(this.#counters)) this.#counters[k] = 0;
    }

    /**
     * Sets bar height by ratio.
     */
    setBarRatio(value, ratio) {
        const i = value - this.#min;
        if (i < 0 || i >= this.#range) return;
        const r = Math.max(0, Math.min(1, ratio));
        const plotH = this.#plotHeight();
        let barH = r * plotH;
        if (r > 0) barH = Math.max(barH, AlixHisto.#MIN_BAR_PX);
        const rect = this.#bars[i];
        rect.setAttribute("y", String(plotH - barH));
        rect.setAttribute("height", String(barH));
        rect.dataset.ratio = String(r);
        this.#counters.setBarRatio++;
    }

    /**
     * Tags the bars group with a CSS class identifying the column
     * currently displayed. Removes any previously set {@code col-*}
     * class. Allows CSS to vary bar color per column:
     *
     *   svg.alix-histo .bars.col-spans  rect { fill: ...; }
     *   svg.alix-histo .bars.col-tokens rect { fill: ...; }
     *
     * @param {string|null} col column name, or null/empty to clear
     */
    setCol(col) {
        const classes = this.#barsGroup.classList;
        for (const c of [...classes]) {
            if (c.startsWith("col-")) classes.remove(c);
        }
        if (col) classes.add(`col-${col}`);
    }

    /**
     * Sets all bar heights from rows. See class doc.
     */
    setData(maxHeight, rows) {
        const t0 = performance.now();
        this.#counters.setData++;
        // Clear any previous labels so unmatched bins fall back to value only.
        for (let i = 0; i < this.#range; i++) {
            delete this.#bars[i].dataset.label;
        }
        if (!(maxHeight > 0)) {
            for (let i = 0; i < this.#range; i++) this.setBarRatio(this.#min + i, 0);
            this.#emit("histo:setdata", { maxHeight, rowCount: 0, ms: performance.now() - t0 });
            return;
        }
        const seen = new Set();
        for (const row of rows) {
            const v = row.value;
            if (v < this.#min || v > this.#max) continue;
            const h = Math.min(row.height, maxHeight);
            this.setBarRatio(v, h / maxHeight);
            seen.add(v);
            if (row.label !== undefined) {
                this.#bars[v - this.#min].dataset.label = row.label;
            }
        }
        for (let v = this.#min; v <= this.#max; v++) {
            if (!seen.has(v)) this.setBarRatio(v, 0);
        }
        this.#emit("histo:setdata", {
            maxHeight, rowCount: rows.length, ms: performance.now() - t0
        });
    }

    /**
     * Moves handles, repositions curtains, writes inputs and fires a
     * {@code change} event on each input (so consumers listening on
     * inputs see the commit). Emits {@code histo:setrange} on the SVG.
     *
     * During an active drag, intermediate updates are made via
     * {@link #previewRange} which does NOT fire change events; only
     * the final pointerup-triggered call to {@code setRange} commits.
     */
    setRange(start, end) {
        this.#barRestore = null;
        this.#commitRange(start, end);
    }

    /**
     * Commits a range without clearing the saved bar-toggle range.
     *
     * @param {number} start
     * @param {number} end
     */
    #commitRange(start, end) {
        this.#counters.setRange++;
        let s = Math.max(this.#min, Math.min(this.#max, start));
        let e = Math.max(this.#min, Math.min(this.#max, end));
        if (s > e) [s, e] = [e, s];
        this.#rangeStart = s;
        this.#rangeEnd = e;
        this.#updating = true;
        try {
            this.#writeInputs();
            // Dispatch within the guard so input change listeners that
            // call back into #wireInputs are no-ops (re-entry suppressed).
            this.#dispatchInputChange();
        } finally {
            this.#updating = false;
        }
        this.#positionHandles();
        this.#positionCurtains();
        this.#emit("histo:setrange", { start: s, end: e });
    }

    #buildElements() {
        const ygrid = this.#group("ygrid");
        this.#ygridLines = ["top", "middle", "bottom"].map(cls => {
            const line = document.createElementNS(AlixHisto.#SVG_NS, "line");
            line.setAttribute("class", cls);
            ygrid.appendChild(line);
            return line;
        });

        const xgrid = this.#group("xgrid");
        this.#step1Lines = [];
        this.#step2Lines = [];
        const firstSmall = Math.ceil(this.#min / this.#step2) * this.#step2;
        for (let v = firstSmall; v <= this.#max; v += this.#step2) {
            if (v % this.#step1 === 0) continue;
            const line = this.#createTickLine(xgrid, "step2");
            line.dataset.value = String(v);
            this.#step2Lines.push(line);
        }
        const firstBig = Math.ceil(this.#min / this.#step1) * this.#step1;
        for (let v = firstBig; v <= this.#max; v += this.#step1) {
            const line = this.#createTickLine(xgrid, "step1");
            line.dataset.value = String(v);
            this.#step1Lines.push(line);
        }

        const curtains = this.#group("curtains");
        this.#curtainLeft = document.createElementNS(AlixHisto.#SVG_NS, "rect");
        this.#curtainLeft.setAttribute("class", "left");
        this.#curtainRight = document.createElementNS(AlixHisto.#SVG_NS, "rect");
        this.#curtainRight.setAttribute("class", "right");
        curtains.appendChild(this.#curtainLeft);
        curtains.appendChild(this.#curtainRight);

        const bars = this.#group("bars");
        this.#barsGroup = bars;
        this.#bars = new Array(this.#range);
        for (let i = 0; i < this.#range; i++) {
            const rect = document.createElementNS(AlixHisto.#SVG_NS, "rect");
            rect.dataset.value = String(this.#min + i);
            rect.dataset.ratio = "0";
            bars.appendChild(rect);
            this.#bars[i] = rect;
        }

        const handles = this.#group("handles");
        this.#startHandle = document.createElementNS(AlixHisto.#SVG_NS, "rect");
        this.#startHandle.setAttribute("class", "start");
        this.#endHandle = document.createElementNS(AlixHisto.#SVG_NS, "rect");
        this.#endHandle.setAttribute("class", "end");
        handles.appendChild(this.#startHandle);
        handles.appendChild(this.#endHandle);

        const xaxis = this.#group("xaxis");
        this.#labels = [];
        for (let v = firstBig; v <= this.#max; v += this.#step1) {
            const text = document.createElementNS(AlixHisto.#SVG_NS, "text");
            text.setAttribute("text-anchor", "middle");
            text.setAttribute("dominant-baseline", "text-after-edge");
            text.dataset.value = String(v);
            text.textContent = String(v);
            xaxis.appendChild(text);
            this.#labels.push(text);
        }
    }

    #createTickLine(parent, cls) {
        const line = document.createElementNS(AlixHisto.#SVG_NS, "line");
        line.setAttribute("class", cls);
        parent.appendChild(line);
        return line;
    }

    /**
     * Dispatches a {@code change} event on both inputs, so consumers
     * listening on input.change see commit notifications uniformly
     * (whether the source was keyboard, click, or drag).
     */
    #dispatchInputChange() {
        const ev = () => new Event("change", { bubbles: true });
        this.#startInput.dispatchEvent(ev());
        this.#endInput.dispatchEvent(ev());
    }

    #emit(type, detail) {
        this.#svg.dispatchEvent(new CustomEvent(type, { detail, bubbles: false }));
    }

    #group(cls) {
        const g = document.createElementNS(AlixHisto.#SVG_NS, "g");
        g.setAttribute("class", cls);
        this.#svg.appendChild(g);
        return g;
    }

    /**
     * Inner plot width.
     */
    #innerWidth() {
        return Math.max(0, this.#svg.clientWidth - 2 * this.#handleWidth);
    }

    #initSvg() {
        this.#svg.classList.add("alix-histo");
        this.#svg.removeAttribute("viewBox");
        this.#svg.removeAttribute("preserveAspectRatio");
        while (this.#svg.firstChild) this.#svg.removeChild(this.#svg.firstChild);
    }

    #layout() {
        const t0 = performance.now();
        this.#counters.layout++;
        const w = this.#svg.clientWidth;
        const h = this.#svg.clientHeight;
        if (w <= 0 || h <= 0) {
            this.#emit("histo:layout", { w, h, skipped: true });
            return;
        }

        const plotH = h - AlixHisto.#LABEL_AREA;
        const innerW = this.#innerWidth();
        const left = this.#handleWidth;

        const ys = [0, plotH / 2, plotH];
        this.#ygridLines.forEach((line, i) => {
            line.setAttribute("x1", "0");
            line.setAttribute("x2", String(w));
            line.setAttribute("y1", String(ys[i]));
            line.setAttribute("y2", String(ys[i]));
        });

        const tickEnd = plotH + AlixHisto.#TICK_OVERSHOOT;
        const positionTick = (line) => {
            const x = this.#valueToX(parseInt(line.dataset.value, 10), innerW) + left;
            line.setAttribute("x1", String(x));
            line.setAttribute("x2", String(x));
            line.setAttribute("y1", "0");
            line.setAttribute("y2", String(tickEnd));
        };
        this.#step2Lines.forEach(positionTick);
        this.#step1Lines.forEach(positionTick);

        const barW = innerW / this.#range;
        for (let i = 0; i < this.#range; i++) {
            const rect = this.#bars[i];
            rect.setAttribute("x", String(left + i * barW));
            rect.setAttribute("width", String(barW));
            const r = parseFloat(rect.dataset.ratio) || 0;
            const barH = r * plotH;
            rect.setAttribute("y", String(plotH - barH));
            rect.setAttribute("height", String(barH));
        }

        this.#labels.forEach((text) => {
            const v = parseInt(text.dataset.value, 10);
            text.setAttribute("x", String(this.#valueToX(v, innerW) + left));
            text.setAttribute("y", String(h));
        });

        this.#positionHandles();
        this.#positionCurtains();
        this.#emit("histo:layout", { w, h, ms: performance.now() - t0 });
    }

    #parseInput(input) {
        const n = parseInt(input.value, 10);
        return Number.isFinite(n) ? n : NaN;
    }

    #plotHeight() {
        return this.#svg.clientHeight - AlixHisto.#LABEL_AREA;
    }

    /**
     * Updates curtain rects so they cover the area outside the range.
     */
    #positionCurtains() {
        const w = this.#svg.clientWidth;
        const h = this.#svg.clientHeight;
        if (w <= 0 || h <= 0) return;
        const plotH = h - AlixHisto.#LABEL_AREA;
        const innerW = this.#innerWidth();
        const left = this.#handleWidth;

        const sx = this.#valueToX(this.#rangeStart, innerW) + left;
        const ex = this.#valueToX(this.#rangeEnd + 1, innerW) + left;

        this.#curtainLeft.setAttribute("x", "0");
        this.#curtainLeft.setAttribute("y", "0");
        this.#curtainLeft.setAttribute("width", String(Math.max(0, sx - left)));
        this.#curtainLeft.setAttribute("height", String(plotH));

        this.#curtainRight.setAttribute("x", String(ex));
        this.#curtainRight.setAttribute("y", "0");
        this.#curtainRight.setAttribute("width", String(Math.max(0, w - left - ex)));
        this.#curtainRight.setAttribute("height", String(plotH));
    }

    #positionHandles() {
        const w = this.#svg.clientWidth;
        const h = this.#svg.clientHeight;
        if (w <= 0 || h <= 0) return;
        const plotH = h - AlixHisto.#LABEL_AREA;
        const innerW = this.#innerWidth();
        const left = this.#handleWidth;

        const sx = this.#valueToX(this.#rangeStart, innerW) + left;
        const ex = this.#valueToX(this.#rangeEnd + 1, innerW) + left;

        this.#startHandle.setAttribute("x", String(sx - this.#handleWidth));
        this.#startHandle.setAttribute("y", "0");
        this.#startHandle.setAttribute("width", String(this.#handleWidth));
        this.#startHandle.setAttribute("height", String(plotH));

        this.#endHandle.setAttribute("x", String(ex));
        this.#endHandle.setAttribute("y", "0");
        this.#endHandle.setAttribute("width", String(this.#handleWidth));
        this.#endHandle.setAttribute("height", String(plotH));
    }

    /**
     * Updates range state and visuals without emitting setrange. Used
     * during drag for live feedback. Writes the bound inputs silently
     * so they reflect the in-progress value; the public {@link #setRange}
     * fires only on commit (pointerup) with the final value.
     *
     * @param {number} start
     * @param {number} end
     */
    #previewRange(start, end) {
        const s = Math.max(this.#min, Math.min(this.#max, start));
        const e = Math.max(this.#min, Math.min(this.#max, end));
        if (s === this.#rangeStart && e === this.#rangeEnd) return;
        this.#rangeStart = s;
        this.#rangeEnd = e;
        this.#updating = true;
        try {
            this.#writeInputs();
        } finally {
            this.#updating = false;
        }
        this.#positionHandles();
        this.#positionCurtains();
    }

    #readHandleWidth() {
        const v = getComputedStyle(this.#svg).getPropertyValue("--handle-width").trim();
        const n = parseFloat(v);
        return Number.isFinite(n) && n > 0 ? n : 6;
    }

    /**
     * Maps a pixel x-position back to a value. Returns the integer
     * value of the bar under that x, or null if outside the plot.
     */
    #xToValue(xPx) {
        const left = this.#handleWidth;
        const innerW = this.#innerWidth();
        if (innerW <= 0) return null;
        const t = (xPx - left) / innerW;
        if (t < 0 || t >= 1) return null;
        return this.#min + Math.floor(t * this.#range);
    }

    #valueToX(value, innerWidth) {
        return ((value - this.#min) / this.#range) * innerWidth;
    }

    /**
     * Click handler. Clicking an actual bar toggles a single-year range:
     * the first click saves the current range and selects that year, and
     * clicking the same bar again restores the saved range. Clicking empty
     * plot area keeps the normal nearest-handle logic.
     *
     * Clicks on handles are ignored because they are drag intents.
     */
    #wireClicks() {
        this.#svg.addEventListener("click", (ev) => {
            if (ev.target === this.#startHandle || ev.target === this.#endHandle) return;
            // Suppress the click that follows a drag (browsers emit click
            // after pointerup if movement was small; drag handler clears
            // #drag on pointerup, but the click event arrives after).
            if (this.#dragJustEnded) {
                this.#dragJustEnded = false;
                return;
            }

            const rect = this.#svg.getBoundingClientRect();
            const x = ev.clientX - rect.left;

            // An actual histogram bar was clicked, not merely the x-position
            // corresponding to its year.
            if (ev.target.parentNode === this.#barsGroup) {
                const v = parseInt(ev.target.dataset.value, 10);
                if (!Number.isFinite(v)) return;

                this.#counters.click++;

                let s;
                let e;
                if (
                    this.#barRestore?.value === v
                    && this.#rangeStart === v
                    && this.#rangeEnd === v
                ) {
                    s = this.#barRestore.start;
                    e = this.#barRestore.end;
                    this.#barRestore = null;
                } else {
                    this.#barRestore = {
                        value: v,
                        start: this.#rangeStart,
                        end: this.#rangeEnd,
                    };
                    s = v;
                    e = v;
                }

                this.#emit("histo:click", {
                    x,
                    value: v,
                    action: { start: s, end: e }
                });
                this.#commitRange(s, e);
                return;
            }

            const v = this.#xToValue(x);
            if (v === null) return;

            // Any ordinary plot click abandons the single-year toggle.
            this.#barRestore = null;

            this.#counters.click++;
            let s = this.#rangeStart;
            let e = this.#rangeEnd;

            if (v < s) {
                s = v;
            } else if (v > e) {
                e = v;
            } else {
                const distStart = v - s;
                const distEnd = e - v;
                if (distStart < distEnd) s = v;
                else e = v;
            }

            this.#emit("histo:click", { x, value: v, action: { start: s, end: e } });
            this.#commitRange(s, e);
        });
    }

    /**
     * Wires pointer events on the two handles. During drag, the handle
     * follows the cursor and the visual is updated in real time. The
     * public {@link #setRange} fires only on pointerup, so consumers
     * see one commit event per gesture.
     */
    #wireDrag() {
        let startX = 0;
        const onPointerDown = (which) => (ev) => {
            ev.preventDefault();
            const handle = which === "start" ? this.#startHandle : this.#endHandle;
            handle.setPointerCapture(ev.pointerId);
            this.#drag = which;
            startX = ev.clientX;
            this.#counters.drag++;
        };
        const onPointerMove = (ev) => {
            if (!this.#drag) return;
            ev.preventDefault();
            const rect = this.#svg.getBoundingClientRect();
            const x = ev.clientX - rect.left;
            const v = this.#xToValue(x);
            if (v === null) return;

            let s = this.#rangeStart;
            let e = this.#rangeEnd;
            if (this.#drag === "start") {
                s = Math.min(v, e);
            } else {
                e = Math.max(v, s);
            }
            this.#previewRange(s, e);
        };
        const onPointerUp = (ev) => {
            if (!this.#drag) return;
            ev.preventDefault();
            const handle = this.#drag === "start" ? this.#startHandle : this.#endHandle;
            try { handle.releasePointerCapture(ev.pointerId); } catch {}
            const moved = Math.abs(ev.clientX - startX) > 2;
            this.#drag = null;
            // Only suppress the synthetic click if the gesture was
            // stationary (browsers fire click after pointerup only when
            // movement was tiny). For movement drags, no click is emitted
            // and the flag would erroneously eat the user's next real click.
            this.#dragJustEnded = !moved;
            this.setRange(this.#rangeStart, this.#rangeEnd);
        };

        this.#startHandle.addEventListener("pointerdown", onPointerDown("start"));
        this.#endHandle.addEventListener("pointerdown", onPointerDown("end"));
        this.#svg.addEventListener("pointermove", onPointerMove);
        this.#svg.addEventListener("pointerup", onPointerUp);
        this.#svg.addEventListener("pointercancel", onPointerUp);
    }

    /**
     * Wires hover behavior. Creates a floating &lt;div&gt; tooltip
     * appended to the SVG's parent (which must be a positioned
     * ancestor — typically a wrapper with {@code position: relative}).
     * On pointermove over the plot, resolves x to a value, reads the
     * matching bar's {@code data-label} (set by setData), positions
     * and shows the tooltip. On pointerleave, hides it. Suppressed
     * during drag.
     */
    #wireHover() {
        const parent = this.#svg.parentElement;
        if (!parent) return;
        this.#tooltip = document.createElement("div");
        this.#tooltip.className = "alix-histo-tooltip";
        this.#tooltip.style.display = "none";
        parent.appendChild(this.#tooltip);

        this.#svg.addEventListener("pointermove", (ev) => {
            if (this.#drag) {
                this.#tooltip.style.display = "none";
                return;
            }
            const rect = this.#svg.getBoundingClientRect();
            const x = ev.clientX - rect.left;
            const v = this.#xToValue(x);
            if (v === null) {
                this.#tooltip.style.display = "none";
                return;
            }
            const bar = this.#bars[v - this.#min];
            const text = bar.dataset.label || String(v);
            this.#tooltip.innerHTML = text;
            // Show first so offsetWidth is measurable, then position.
            this.#tooltip.style.display = "";
            const tipW = this.#tooltip.offsetWidth;
            const svgW = rect.width;
            const tx = Math.max(0, Math.min(svgW - tipW, x - tipW / 2));
            this.#tooltip.style.transform = `translate(${tx}px, 0)`;
        });
        this.#svg.addEventListener("pointerleave", () => {
            this.#tooltip.style.display = "none";
        });
    }

    #wireInputs() {
        const onChange = () => {
            if (this.#updating) return;
            const s = this.#parseInput(this.#startInput);
            const e = this.#parseInput(this.#endInput);
            if (Number.isNaN(s) || Number.isNaN(e)) return;
            this.setRange(s, e);
        };
        this.#startInput.addEventListener("change", onChange);
        this.#endInput.addEventListener("change", onChange);
    }

    #writeInputs() {
        this.#startInput.value = String(this.#rangeStart);
        this.#endInput.value = String(this.#rangeEnd);
    }
}
