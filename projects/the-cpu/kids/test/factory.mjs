import { add, binaryValue, splitWork } from '../js/factory.js';

if (binaryValue([0, 0, 0, 0, 0, 1, 0, 1]) !== 5) throw new Error('binary 5');
if (binaryValue([0, 0, 0, 0, 1, 0, 0, 0]) !== 8) throw new Error('binary 8');
if (binaryValue([0, 0, 1, 0, 1, 0, 1, 0]) !== 42) throw new Error('binary 42');
if (add(5, 3) !== 8) throw new Error('add');
const parts = splitWork(100, 16);
if (parts.reduce((a, b) => a + b, 0) !== 100) throw new Error('split total');
if (Math.max(...parts) - Math.min(...parts) > 1) throw new Error('split balance');
if (splitWork(100, 1)[0] !== 100) throw new Error('one worker');
console.log('kids factory ok');
