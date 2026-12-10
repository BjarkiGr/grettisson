// =========================================================
// Properties sidebar. Shows the selected component's type, live
// pin values and editable props (switch state, clock period, bus
// width, ROM contents, port name). Shows circuit info when nothing
// is selected.
// =========================================================
import { defOf, pinsOf, resizeComponent } from '../core/component.js';
import { getMacro } from '../core/macros.js';
import { format, isHigh } from '../core/value.js';

export class Properties {
  constructor(root, editor) {
    this.root = root;
    this.editor = editor;
  }

  update() {
    if (!this.root || !this.editor) return;
    const comp = this.editor.getSelectedComponent();
    this.root.innerHTML = '';
    this.root.appendChild(comp ? this.componentCard(comp) : this.circuitInfo());
  }

  componentCard(comp) {
    const def = defOf(comp);
    const resolved = pinsOf(comp);
    const wrap = document.createElement('div');
    wrap.className = 'prop-card';

    const title = document.createElement('h3');
    title.className = 'prop-title';
    if (comp.type === 'MACRO') {
      const macro = getMacro(comp.props.macroId);
      title.textContent = (macro && macro.name) || 'Preset';
    } else {
      title.textContent = def.label;
    }
    wrap.appendChild(title);

    const typeLine = document.createElement('div');
    typeLine.className = 'prop-type';
    typeLine.textContent = comp.type + '  @  ' + Math.round(comp.x) + ', ' + Math.round(comp.y);
    wrap.appendChild(typeLine);

    const propsSection = document.createElement('div');
    this.addProps(propsSection, comp, def);
    if (propsSection.children.length) wrap.appendChild(propsSection);

    const pins = document.createElement('div');
    pins.className = 'prop-pins';
    this.addPins(pins, resolved.inputs, comp, 'in');
    this.addPins(pins, resolved.outputs, comp, 'out');
    wrap.appendChild(pins);

    const actions = document.createElement('div');
    actions.className = 'prop-actions';
    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'prop-delete';
    del.textContent = 'Delete component';
    del.addEventListener('click', () => this.editor.deleteSelection());
    actions.appendChild(del);
    wrap.appendChild(actions);

    return wrap;
  }

  addProps(container, comp, def) {
    const settle = () => { this.editor.simulator.settle(); this.editor.refresh(); };

    if (comp.type === 'SWITCH') {
      const row = document.createElement('label');
      row.className = 'prop-row';
      const chk = document.createElement('input');
      chk.type = 'checkbox';
      chk.checked = !!comp.props.value;
      chk.addEventListener('change', () => { comp.props.value = chk.checked ? 1 : 0; settle(); });
      row.appendChild(chk);
      row.appendChild(document.createTextNode(' Switch state'));
      container.appendChild(row);
    }

    if (comp.type === 'CLOCK') {
      container.appendChild(this.numberField('Period (ticks)', comp.props.period || 4, 2, 64, (v) => {
        comp.props.period = v; settle();
      }));
    }

    if (comp.type === 'INPUT') {
      container.appendChild(this.numberField('Value', comp.props.value || 0, 0, 65535, (v) => {
        comp.props.value = v; settle(); this.update();
      }));
    }

    if (def.widthProp || def.width) {
      container.appendChild(this.numberField('Width (bits)', comp.props.width || def.width || 1, 1, 32, (v) => {
        comp.props.width = v;
        resizeComponent(comp);
        settle();
        this.update();
      }));
    }

    if (comp.type === 'PORT_IN' || comp.type === 'PORT_OUT') {
      const row = document.createElement('label');
      row.className = 'prop-row';
      const input = document.createElement('input');
      input.type = 'text';
      input.className = 'prop-text';
      input.value = comp.props.name || '';
      input.placeholder = comp.type === 'PORT_IN' ? 'in' : 'out';
      input.addEventListener('change', () => { comp.props.name = input.value; this.update(); });
      row.appendChild(document.createTextNode('Name '));
      row.appendChild(input);
      container.appendChild(row);
    }

    if (comp.type === 'ROM') {
      const row = document.createElement('div');
      row.className = 'prop-field';
      const label = document.createElement('label');
      label.textContent = 'Contents (comma-separated)';
      const ta = document.createElement('textarea');
      ta.className = 'prop-textarea';
      ta.rows = 3;
      ta.value = Array.isArray(comp.props.data) ? comp.props.data.join(', ') : '';
      ta.addEventListener('change', () => {
        const parts = ta.value.split(/[,\s]+/).filter((s) => s.length);
        comp.props.data = parts.map((s) => parseInt(s, 10) || 0);
        settle();
      });
      row.appendChild(label);
      row.appendChild(ta);
      container.appendChild(row);
    }

    if (comp.type === 'CPU8') {
      const row = document.createElement('div');
      row.className = 'prop-field';
      const label = document.createElement('label');
      label.textContent = 'Program (comma-separated bytes)';
      const ta = document.createElement('textarea');
      ta.className = 'prop-textarea';
      ta.rows = 3;
      ta.value = Array.isArray(comp.props.program) ? comp.props.program.join(', ') : '';
      ta.addEventListener('change', () => {
        const parts = ta.value.split(/[,\s]+/).filter((s) => s.length);
        comp.props.program = parts.map((s) => parseInt(s, 10) || 0);
        settle();
        this.update();
      });
      row.appendChild(label);
      row.appendChild(ta);
      container.appendChild(row);
    }
  }

  numberField(labelText, value, min, max, onChange) {
    const row = document.createElement('label');
    row.className = 'prop-row';
    const input = document.createElement('input');
    input.type = 'number';
    input.className = 'prop-number';
    input.min = String(min);
    input.max = String(max);
    input.value = String(value);
    input.addEventListener('change', () => {
      let v = parseInt(input.value, 10);
      if (isNaN(v)) v = min;
      v = Math.max(min, Math.min(max, v));
      input.value = String(v);
      onChange(v);
    });
    row.appendChild(document.createTextNode(labelText + ' '));
    row.appendChild(input);
    return row;
  }

  addPins(container, list, comp, dir) {
    list.forEach((p, i) => {
      const value = dir === 'in' ? comp.in[i] : comp.out[i];
      const high = Array.isArray(value) ? value.some((b) => b) : isHigh(value);
      const line = document.createElement('div');
      line.className = 'prop-pin' + (high ? ' high' : '');
      const name = document.createElement('span');
      name.className = 'prop-pin-name';
      name.textContent = (dir === 'in' ? 'in ' : 'out ') + p.name + (p.width > 1 ? '[' + p.width + ']' : '');
      const val = document.createElement('span');
      val.className = 'prop-pin-value';
      val.textContent = format(value);
      line.appendChild(name);
      line.appendChild(val);
      container.appendChild(line);
    });
  }

  circuitInfo() {
    const wrap = document.createElement('div');
    wrap.className = 'prop-card prop-empty';
    const h = document.createElement('h3');
    h.className = 'prop-title';
    h.textContent = 'Circuit';
    wrap.appendChild(h);
    const c = this.editor.circuit;
    const info = document.createElement('div');
    info.className = 'prop-type';
    info.textContent = c.components.size + ' components  ·  ' + c.wires.length + ' wires';
    wrap.appendChild(info);
    const hint = document.createElement('p');
    hint.className = 'prop-hint';
    hint.textContent = 'Select a component to edit it, or drag one from the library. Click a switch to toggle it.';
    wrap.appendChild(hint);
    return wrap;
  }
}