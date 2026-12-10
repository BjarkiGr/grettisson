// =========================================================
// Component library sidebar. Lists every registered component
// grouped by category, plus a Presets section for saved macros.
// Drag an item onto the canvas to place it, or click it to arm
// click-to-place (Escape cancels).
// =========================================================
import { byCategory } from '../core/registry.js';
import { listMacros } from '../core/macros.js';

// Unicode escapes keep this source ASCII-safe while still showing
// recognisable symbols in the palette.
const ICONS = {
  AND: '\u2227', OR: '\u2228', NOT: '\u00AC', NAND: '\u22BC', NOR: '\u22BD',
  XOR: '\u2295', XNOR: '\u2299',
  SWITCH: '\u2194', LED: '\u25CF', HIGH: '1', LOW: '0', CLOCK: '\u23F1',
  DFF: '\u25B7', REGISTER: '\u2261', COUNTER: '\u21BB',
  HALF_ADDER: '\u00B1', FULL_ADDER: '\u00B1', ADDER: '\u00B1', ALU: '\u00B1',
  MUX2: '\u21CC', MUX4: '\u21CC', DEC2: '\u21D4', DEC3: '\u21D4',
  RAM: '\u2261', ROM: '\u2261',
  PORT_IN: '\u2192', PORT_OUT: '\u2190', MACRO: '\u25A6',
  CPU8: '\u25A3',
};

function iconFor(type) {
  return ICONS[type] || '\u25AB';
}

export class Library {
  constructor(root, editor) {
    this.root = root;
    this.editor = editor;
    this.render();
  }

  render() {
    this.root.innerHTML = '';
    const groups = byCategory();
    for (const entry of groups) {
      const category = entry[0];
      // The generic MACRO type is placed via the Presets section instead.
      const defs = entry[1].filter((d) => d.type !== 'MACRO');
      if (!defs.length) continue;
      const section = document.createElement('div');
      section.className = 'lib-group';
      const h = document.createElement('h3');
      h.className = 'lib-category';
      h.textContent = category;
      section.appendChild(h);
      const list = document.createElement('div');
      list.className = 'lib-list';
      for (const def of defs) {
        const item = this.makeItem(iconFor(def.type), def.label, def.type + ' - drag to the canvas or click to place');
        item.dataset.type = def.type;
        this.attachDrag(item, def.type, null);
        list.appendChild(item);
      }
      section.appendChild(list);
      this.root.appendChild(section);
    }
    this.renderPresets();
  }

  renderPresets() {
    const macros = listMacros();
    const section = document.createElement('div');
    section.className = 'lib-group';
    const h = document.createElement('h3');
    h.className = 'lib-category';
    h.textContent = 'Presets';
    section.appendChild(h);
    const list = document.createElement('div');
    list.className = 'lib-list';
    if (!macros.length) {
      const empty = document.createElement('div');
      empty.className = 'lib-empty';
      empty.textContent = 'No presets yet. Build a circuit using In/Out ports, then Make Preset.';
      list.appendChild(empty);
    }
    for (const macro of macros) {
      const item = this.makeItem('\u25A6', macro.name, macro.name + ' - drag to the canvas or click to place');
      item.dataset.macro = macro.id;
      item.classList.add('lib-preset');
      this.attachDrag(item, 'MACRO', { macroId: macro.id });
      list.appendChild(item);
    }
    section.appendChild(list);
    this.root.appendChild(section);
  }

  makeItem(iconText, labelText, title) {
    const item = document.createElement('button');
    item.type = 'button';
    item.className = 'lib-item';
    item.title = title;
    const icon = document.createElement('span');
    icon.className = 'lib-icon';
    icon.textContent = iconText;
    const label = document.createElement('span');
    label.className = 'lib-label';
    label.textContent = labelText;
    item.appendChild(icon);
    item.appendChild(label);
    return item;
  }

  attachDrag(item, type, props) {
    item.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      const startX = e.clientX;
      const startY = e.clientY;
      let moved = false;
      const ghost = document.createElement('div');
      ghost.className = 'lib-ghost';
      ghost.textContent = item.textContent;
      ghost.style.left = startX + 'px';
      ghost.style.top = startY + 'px';
      document.body.appendChild(ghost);

      const onMove = (ev) => {
        if (Math.hypot(ev.clientX - startX, ev.clientY - startY) > 5) moved = true;
        ghost.style.left = ev.clientX + 'px';
        ghost.style.top = ev.clientY + 'px';
      };
      const onUp = (ev) => {
        window.removeEventListener('pointermove', onMove);
window.removeEventListener('pointerup', onUp);
        if (ghost.parentNode) ghost.parentNode.removeChild(ghost);
        if (moved) {
          this.editor.placeAtClient(type, ev.clientX, ev.clientY, props);
        } else {
          this.editor.armPlacement(type, props);
        }
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    });
  }
}