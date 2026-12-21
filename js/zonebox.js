/* Shared payload-zone drawing. The Cessna side profile (view.js) and the airliner side profile (fleet.js)
   both build their zone boxes and block tray with these functions, so the two views stay identical. */
const ZoneBox = {
  /* One zone box: rectangle, icon, name, arm and weight, centred on the box.
     o: { cls, attrs, x, y, w, h, icon, label, arm, wt, wtCls, wtFill, ty, dy:[label, arm, weight], small } */
  svg(o) {
    if (o.compact) return this.compact(o);
    const cx = o.x + o.w / 2, [dl, da, dw] = o.dy;
    return tag('g', Object.assign({ class: o.cls }, o.attrs),
      tag('rect', { x: o.x, y: o.y, width: o.w, height: o.h, rx: 4 }) +
      icon(o.icon, `x="${cx - 7}" y="${o.ty}" width="14" height="14" style="color:${NAVY}"`) +
      text(cx, o.ty + dl, o.label, { fill: INK, 'font-weight': 600, 'font-size': o.small ? 9 : 10 }) +
      text(cx, o.ty + da, o.arm, { class: 'num', 'font-size': o.small ? 8.5 : 9, fill: INK2 }) +
      text(cx, o.ty + dw, o.wt, { class: o.wtCls || 'num', fill: o.wtFill || NAVY, 'font-size': o.wtSize || 11.5, 'font-weight': 700 }) +
      (o.wt2 ? text(cx, o.ty + dw + 11, '', { class: 'num zw2', fill: INK2, 'font-size': 9 }) : ''));
  },
  /* Compact box for small stations: icon, name, arm and weight, every line sized to fit inside the box. Where the name is short
     the icon sits beside it, otherwise above it. o.limit is the lowest y the text may reach (keeps it clear of the CG bar). */
  compact(o) {
    const est = (s, fs) => s.length * fs * 0.62, fit = (s, fs, maxW) => est(s, fs) > maxW ? Math.max(6, fs * maxW / est(s, fs)) : fs;
    const mw = o.w - 10, cx = o.x + o.w / 2, W = { 'font-weight': 700 };
    const fl = fit(o.label, 10, mw), inline = est(o.label, fl) + 18 <= mw;
    const armT = est(o.arm, 8.5) <= mw ? o.arm : o.arm.replace('ARM ', ''), fa = fit(armT, 8.5, mw);
    const rows = inline ? [9, 19.5, 30.5] : [21, 31.5, 42.5], total = inline ? 32 : 44;
    let top = o.y + (o.h - total) / 2; if (o.limit !== undefined) top = Math.min(top, o.limit - total); top = Math.max(top, o.y + 3);
    const lw = est(o.label, fl), gx = cx - (lw + 18) / 2;
    const head = inline
      ? icon(o.icon, `x="${gx}" y="${top - 1.5}" width="12" height="12" style="color:${NAVY}"`) + text(gx + 18, top + rows[0], o.label, { fill: INK, 'font-weight': 600, 'font-size': fl, 'text-anchor': 'start' })
      : icon(o.icon, `x="${cx - 6}" y="${top}" width="12" height="12" style="color:${NAVY}"`) + text(cx, top + rows[0], o.label, { fill: INK, 'font-weight': 600, 'font-size': fl });
    const body = head + text(cx, top + rows[1], armT, { class: 'num', 'font-size': fa, fill: INK2 }) +
      text(cx, top + rows[2], o.wt, { class: o.wtCls || 'num', fill: o.wtFill || NAVY, 'font-size': 10.5, ...W });
    return tag('g', Object.assign({ class: o.cls }, o.attrs), tag('rect', { x: o.x, y: o.y, width: o.w, height: o.h, rx: 4 }) + body);
  },
  /* The block tray: one button plus one amount box per block. blocks: [[iconKey, label, placeholder], ...]
     names: { btn: 'data-block', box: 'data-bw' } (attribute names differ per view so each view handles its own drags). */
  tray(blocks, names, ph, unitWord) {
    return blocks.map((b, i) => {
      const id = b[3] !== undefined ? b[3] : i;
      return `<div class="blkgrp"><button type="button" ${names.btn}="${id}" aria-pressed="false">${icon(b[0])}<span class="bl">${b[1]}</span></button>` +
        `<input type="number" min="0" step="any" inputmode="decimal" ${names.box}="${id}" placeholder="${b[2] || ph}" aria-label="${b[1]} block ${unitWord(b)}"></div>`;
    }).join('');
  }
};