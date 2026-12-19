import { STATUS } from './constants.js';

export class Component {
  constructor({ id, name, type, config = {} }) {
    this.id = id;
    this.name = name;
    this.type = type;
    this.config = { ...config };
    this.status = STATUS.OFFLINE;
    this.inputs = {};
    this.outputs = {};
    this.error = null;
  }

  reset() {
    this.status = STATUS.IDLE;
    this.error = null;
    this.inputs = {};
    this.outputs = {};
  }

  tick(_cycle) {
    return null;
  }

  read(_addr) {
    throw new Error(`${this.name} does not support reads`);
  }

  write(_addr, _value) {
    throw new Error(`${this.name} does not support writes`);
  }

  diagnostics() {
    return {
      id: this.id,
      name: this.name,
      type: this.type,
      status: this.status,
      error: this.error,
      config: { ...this.config }
    };
  }

  inspect() {
    return this.diagnostics();
  }

  fail(message) {
    this.status = STATUS.ERROR;
    this.error = message;
  }
}
