// =========================================================
// Open / Save modal. Lists built-in examples (fetched as JSON)
// and projects saved in localStorage, and offers save-as.
// =========================================================
import { listSaved } from '../core/serializer.js';

const EXAMPLES = [
  { file: 'basic-gates.json', title: 'Basic Gates', desc: 'Every basic gate driven by switches, read out on LEDs.' },
  { file: 'half-adder.json', title: 'Half Adder', desc: 'Sum = A XOR B, Carry = A AND B.' },
  { file: 'adder-4bit.json', title: '4-bit Adder', desc: 'Four full adders chained into a ripple-carry adder.' },
  { file: 'register-8bit.json', title: '8-bit Register', desc: 'An 8-bit register with clock, enable and reset.' },
  { file: 'ram-demo.json', title: 'RAM Demo', desc: 'Write a byte, then read it back from RAM.' },
  { file: 'cpu-8bit.json', title: '8-bit CPU', desc: 'A complete CPU - fetch, decode and execute from ROM. Runs a countdown program.' },
  { file: 'cpu8-component.json', title: '8-bit CPU (component)', desc: 'The reusable CPU8 component - a full 8-bit CPU. Watch ACC, PC and IR on the bus outputs as it runs.' },
];

export class Modal {
  constructor(handlers) {
    this.handlers = handlers;
    this.el = null;
    this._escHandler = null;
  }

  open(currentName) {
    this.close();
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.addEventListener('click', (e) => { if (e.target === overlay) this.close(); });

    const box = document.createElement('div');
    box.className = 'modal-box';

    const head = document.createElement('div');
    head.className = 'modal-head';
    const h2 = document.createElement('h2');
    h2.textContent = 'Open / Save';
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'modal-close';
    closeBtn.textContent = '\u00D7';
    closeBtn.setAttribute('aria-label', 'Close');
    closeBtn.addEventListener('click', () => this.close());
    head.appendChild(h2);
    head.appendChild(closeBtn);
    box.appendChild(head);

    box.appendChild(this.saveRow(currentName));
    box.appendChild(this.examplesSection());
    box.appendChild(this.savedSection(currentName));

    overlay.appendChild(box);
    document.body.appendChild(overlay);
    this.el = overlay;
    this._escHandler = (e) => { if (e.key === 'Escape') this.close(); };
    window.addEventListener('keydown', this._escHandler);
  }

  saveRow(currentName) {
    const row = document.createElement('div');
    row.className = 'modal-save';
    const label = document.createElement('label');
    label.className = 'modal-label';
    label.textContent = 'Save current circuit as';
    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'modal-name';
    input.value = currentName || 'Untitled';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'primary';
    btn.textContent = 'Save';
    btn.addEventListener('click', () => {
      const name = input.value.trim() || 'Untitled';
      this.handlers.onSaveAs(name);
      this.close();
    });
    row.appendChild(label);
    row.appendChild(input);
    row.appendChild(btn);
    return row;
  }

  examplesSection() {
    const sec = document.createElement('div');
    sec.className = 'modal-section';
    const h = document.createElement('h3');
    h.textContent = 'Examples';
    sec.appendChild(h);
    for (const ex of EXAMPLES) {
      const row = document.createElement('div');
      row.className = 'modal-row';
      const info = document.createElement('div');
      info.className = 'modal-row-info';
      const t = document.createElement('strong');
      t.textContent = ex.title;
      const d = document.createElement('span');
      d.className = 'modal-row-desc';
      d.textContent = ex.desc;
      info.appendChild(t);
      info.appendChild(d);
      const openBtn = document.createElement('button');
      openBtn.type = 'button';
      openBtn.textContent = 'Open';
      openBtn.addEventListener('click', () => {
        fetch('examples/' + ex.file)
          .then((res) => { if (!res.ok) throw new Error('HTTP ' + res.status); return res.json(); })
          .then((data) => { this.handlers.onOpenExample(data); this.close(); })
          .catch((err) => { window.alert('Could not load example: ' + err.message); });
      });
      row.appendChild(info);
      row.appendChild(openBtn);
      sec.appendChild(row);
    }
    return sec;
  }

  savedSection(currentName) {
    const sec = document.createElement('div');
    sec.className = 'modal-section';
    const h = document.createElement('h3');
    h.textContent = 'Saved in this browser';
    sec.appendChild(h);
    const saved = listSaved();
    if (!saved.length) {
      const empty = document.createElement('p');
      empty.className = 'modal-empty';
      empty.textContent = 'Nothing saved yet - use Save above.';
      sec.appendChild(empty);
      return sec;
    }
    for (const name of saved) {
      const row = document.createElement('div');
      row.className = 'modal-row';
      const info = document.createElement('div');
      info.className = 'modal-row-info';
      const t = document.createElement('strong');
      t.textContent = name;
      info.appendChild(t);
      const openBtn = document.createElement('button');
      openBtn.type = 'button';
      openBtn.textContent = 'Open';
      openBtn.addEventListener('click', () => { this.handlers.onOpenSaved(name); this.close(); });
      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'danger';
      delBtn.textContent = 'Delete';
      delBtn.addEventListener('click', () => { this.handlers.onDeleteSaved(name); this.open(currentName); });
      row.appendChild(info);
      row.appendChild(openBtn);
      row.appendChild(delBtn);
      sec.appendChild(row);
    }
    return sec;
  }

  close() {
    if (this._escHandler) {
      window.removeEventListener('keydown', this._escHandler);
      this._escHandler = null;
    }
    if (this.el && this.el.parentNode) this.el.parentNode.removeChild(this.el);
    this.el = null;
  }
}