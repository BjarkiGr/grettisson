/** Museum map. Existing processor pages keep their original URLs. */

export const SECTIONS = [
  {
    id: 'processors',
    title: 'Processors',
    items: [
      { id: 'modern', title: 'Modern CPU', href: '/projects/the-cpu/', blurb: 'Watch a multicore die fetch, decode, and retire instructions.', status: 'live' },
      { id: 'eight', title: '8-bit Computer', href: '/projects/the-cpu/8-bit/', blurb: 'A breadboard CPU you can open down to gates and transistors.', status: 'live' },
      { id: 'oracle', title: 'PROJECT ORACLE', href: '/projects/the-cpu/oracle/', blurb: 'A concept package for tensor, photonic, quantum, and neuromorphic ideas.', status: 'live' }
    ]
  },
  {
    id: 'hardware',
    title: 'Hardware',
    items: [
      { id: 'gpu', title: 'GPU Lab', href: '/projects/the-cpu/gpu/', blurb: 'See why graphics processors split work across many small cores.', status: 'live' },
      { id: 'memory', title: 'Memory Lab', href: '/projects/the-cpu/memory/', blurb: 'Follow data through registers, caches, RAM, and storage.', status: 'live' },
      { id: 'computer', title: 'Complete Computer', href: '/projects/the-cpu/computer/', blurb: 'Open a desktop system and run boot, load, game, and download scenarios.', status: 'live' },
      { id: 'silicon', title: 'Silicon Manufacturing Lab', href: '/projects/the-cpu/silicon/', blurb: 'Walk from purified silicon to a packaged chip.', status: 'live' },
      { id: 'thermal', title: 'Thermal Lab', href: '/projects/the-cpu/thermal/', blurb: 'Watch workload, voltage, cooling, and throttling change temperature.', status: 'live' }
    ]
  },
  {
    id: 'electronics',
    title: 'Electronics',
    items: [
      { id: 'logic-gates', title: 'Logic Gate Lab', href: '/projects/the-cpu/logic-gates/', blurb: 'Toggle switches, read truth tables, and build adders from gates.', status: 'live' },
      { id: 'build-a-cpu', title: 'Build Your Own CPU', href: '/projects/the-cpu/build-a-cpu/', blurb: 'Connect registers, an ALU, and buses into a working educational processor.', status: 'live' }
    ]
  },
  {
    id: 'understand',
    title: 'Understand',
    items: [
      { id: 'code-to-silicon', title: 'Code to Silicon', href: '/projects/the-cpu/code-to-silicon/', blurb: 'Follow a program from tokens to assembly, binary, and CPU execution.', status: 'live' },
      { id: 'history', title: 'History of Computing', href: '/projects/the-cpu/history/', blurb: 'A researched timeline from mechanical calculators to emerging architectures.', status: 'live' },
      { id: 'academy', title: 'Learning Academy', href: '/projects/the-cpu/academy/', blurb: 'Progressive lessons, quizzes, and experiments stored in this browser.', status: 'live' }
    ]
  },
  {
    id: 'experiment',
    title: 'Experiment',
    items: [
      { id: 'benchmark', title: 'Benchmark Arena', href: '/projects/the-cpu/benchmark/', blurb: 'Compare hypothetical processors with a deterministic educational model.', status: 'live' },
      { id: 'experiments', title: 'What Happens When…?', href: '/projects/the-cpu/experiments/', blurb: 'Pause everyday computer activities and inspect each system step.', status: 'live' }
    ]
  },
  {
    id: 'kids',
    title: 'Kids',
    items: [
      { id: 'kids', title: 'Inside the Computer', href: '/projects/the-cpu/kids/', blurb: 'CHIP and the apple factory — a playful tour for younger visitors.', status: 'live' }
    ]
  }
];

export const ALL_LABS = SECTIONS.flatMap((section) => section.items);

export function labById(id) {
  return ALL_LABS.find((item) => item.id === id) || null;
}
