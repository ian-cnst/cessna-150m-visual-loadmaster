/* Shared payload-zone drawing. The Cessna side profile (view.js) and the airliner side profile (fleet.js)
   both build their zone boxes and block tray with these functions, so the two views stay identical. */
const ZoneBox = {
  /* One zone box: rectangle, icon, name, arm and weight, centred on the box.
     o: { cls, attrs, x, y, w, h, icon, label, arm, wt, wtCls, wtFill, ty, dy:[label, arm, weight], small } */
  svg(o) {
    const cx = o.x + o.w / 2, [dl, da, dw] = o.dy;
    return tag('g', Object.assign({ class: o.cls }, o.attrs),
      tag('rect', { x: o.x, y: o.y, width: o.w, height: o.h, rx: 4 }) +
      icon(o.icon, `x="${cx - 7}" y="${o.ty}" width="14" height="14" style="color:${NAVY}"`) +
      text(cx, o.ty + dl, o.label, { fill: INK, 'font-weight': 600, 'font-size': o.small ? 9 : 10 }) +
      text(cx, o.ty + da, o.arm, { class: 'num', 'font-size': o.small ? 8.5 : 9, fill: INK2 }) +
      text(cx, o.ty + dw, o.wt, { class: o.wtCls || 'num', fill: o.wtFill || NAVY, 'font-size': 11.5, 'font-weight': 700 }));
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