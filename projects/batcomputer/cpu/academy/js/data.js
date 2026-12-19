export const LEVELS = [
  {
    id: 1,
    title: 'Computer basics',
    lessons: [
      { id: 'what', title: 'What is a computer?', body: 'A computer follows instructions, stores information, and produces results. The CPU carries out the instructions. Memory holds the working data. Storage keeps files when the power is off.', quiz: { q: 'Which part carries out instructions?', choices: ['CPU', 'SSD', 'Power supply'], answer: 0 }, lab: '/projects/batcomputer/cpu/' },
      { id: 'data', title: 'Information and data', body: 'Text, pictures, and sound are stored as data. The computer does not know a letter or a colour until software interprets the bits.', quiz: { q: 'A picture inside a computer is stored as…', choices: ['Paint', 'Data', 'Heat'], answer: 1 }, lab: '/projects/batcomputer/cpu/memory/' },
      { id: 'binary', title: 'Binary numbers', body: 'Binary uses only 0 and 1. The bits 00001000 mean eight. Each place is a power of two.', quiz: { q: 'What is binary 00000101 in decimal?', choices: ['3', '5', '8'], answer: 1 }, lab: '/projects/batcomputer/cpu/kids/' },
      { id: 'io', title: 'Input and output', body: 'Keyboards, networks, and sensors bring information in. Screens, speakers, and files send results out.', quiz: { q: 'A display is mainly…', choices: ['Input', 'Output', 'A cache'], answer: 1 }, lab: '/projects/batcomputer/cpu/computer/' }
    ]
  },
  {
    id: 2,
    title: 'Digital electronics',
    lessons: [
      { id: 'signals', title: 'Electricity and signals', body: 'Digital circuits treat voltage ranges as high or low. Those two states become 1 and 0.', quiz: { q: 'A digital signal in this museum is shown as…', choices: ['High or low', 'A musical note', 'A filename'], answer: 0 }, lab: '/projects/batcomputer/cpu/logic-gates/' },
      { id: 'gates', title: 'Logic gates', body: 'AND, OR, and NOT are electronic decisions. NAND and NOR are universal: either one can build the others.', quiz: { q: 'AND is high only when…', choices: ['Both inputs are high', 'Any input is high', 'The inputs differ'], answer: 0 }, lab: '/projects/batcomputer/cpu/logic-gates/' },
      { id: 'arith', title: 'Binary arithmetic', body: '1 + 1 in binary is 10: write 0 and carry 1, just as 9 + 1 in decimal writes 0 and carries 1.', quiz: { q: 'Binary 1 + 1 equals…', choices: ['1', '10', '11'], answer: 1 }, lab: '/projects/batcomputer/cpu/logic-gates/' },
      { id: 'adders', title: 'Adders and circuits', body: 'A half-adder uses XOR for the sum and AND for the carry. Full adders chain into a ripple-carry adder.', quiz: { q: 'A half-adder carry bit is…', choices: ['A AND B', 'A OR B', 'NOT A'], answer: 0 }, lab: '/projects/batcomputer/cpu/logic-gates/' }
    ]
  },
  {
    id: 3,
    title: 'Processor architecture',
    lessons: [
      { id: 'cpu', title: 'CPU components', body: 'A CPU contains registers, an ALU, a control unit, and paths to memory.', quiz: { q: 'The ALU is for…', choices: ['Arithmetic and logic', 'Storing files', 'Cooling'], answer: 0 }, lab: '/projects/batcomputer/cpu/8-bit/' },
      { id: 'regs', title: 'Registers', body: 'Registers are the fastest storage, sitting inside the CPU beside the units that use them.', quiz: { q: 'Registers are…', choices: ['Inside the CPU', 'On the SSD', 'In the power supply'], answer: 0 }, lab: '/projects/batcomputer/cpu/8-bit/' },
      { id: 'alu', title: 'ALU', body: 'The arithmetic logic unit adds, subtracts, and compares. Flags record facts such as a zero result.', quiz: { q: '5 + 3 in the ALU produces…', choices: ['8', '53', '2'], answer: 0 }, lab: '/projects/batcomputer/cpu/build-a-cpu/' },
      { id: 'isa', title: 'Instructions', body: 'An instruction is a coded command such as load, add, or store. The 8-bit computer uses a tiny teaching instruction set.', quiz: { q: 'OUT on the 8-bit CPU…', choices: ['Shows a value', 'Turns off the display', 'Formats the SSD'], answer: 0 }, lab: '/projects/batcomputer/cpu/code-to-silicon/' },
      { id: 'mem', title: 'Memory', body: 'The CPU fetches instructions and data from memory using addresses.', quiz: { q: 'An address tells the computer…', choices: ['Where a value lives', 'How hot the chip is', 'The user’s name'], answer: 0 }, lab: '/projects/batcomputer/cpu/memory/' },
      { id: 'fde', title: 'Fetch-decode-execute', body: 'The CPU fetches an instruction, decodes it, executes it, and repeats.', quiz: { q: 'Fetch means…', choices: ['Read the next instruction', 'Draw a pixel', 'Cool the chip'], answer: 0 }, lab: '/projects/batcomputer/cpu/' }
    ]
  },
  {
    id: 4,
    title: 'Modern computing',
    lessons: [
      { id: 'multi', title: 'Multicore processors', body: 'A modern CPU often contains several cores that can run work at the same time.', quiz: { q: 'More cores help most when…', choices: ['Work can be split', 'The program is a single tiny add', 'The power is off'], answer: 0 }, lab: '/projects/batcomputer/cpu/' },
      { id: 'gpu', title: 'GPUs', body: 'GPUs use many smaller cores to do similar work in parallel.', quiz: { q: 'A GPU is especially good at…', choices: ['Many similar calculations', 'Replacing RAM', 'Generating electricity'], answer: 0 }, lab: '/projects/batcomputer/cpu/gpu/' },
      { id: 'cache', title: 'Caches', body: 'Caches keep recently used data close to the CPU. A hit is fast. A miss goes farther down the hierarchy.', quiz: { q: 'A cache hit means…', choices: ['The value was found in the cache', 'The SSD failed', 'The clock stopped'], answer: 0 }, lab: '/projects/batcomputer/cpu/memory/' },
      { id: 'ram', title: 'RAM', body: 'RAM holds running programs. It is faster than an SSD and loses its contents without power.', quiz: { q: 'RAM is…', choices: ['Volatile working memory', 'A permanent archive', 'A cooling fan'], answer: 0 }, lab: '/projects/batcomputer/cpu/memory/' },
      { id: 'parallel', title: 'Parallel computing', body: 'Some problems split cleanly across many workers. Others stay mostly serial.', quiz: { q: 'Adding two long arrays is…', choices: ['Easy to parallelise', 'Impossible on a GPU', 'Only a storage task'], answer: 0 }, lab: '/projects/batcomputer/cpu/gpu/' },
      { id: 'gfx', title: 'Graphics processing', body: 'A simplified pipeline transforms geometry, rasterises triangles, shades pixels, and writes a framebuffer.', quiz: { q: 'Rasterisation turns shapes into…', choices: ['Pixels', 'Files', 'Voltages on the wall socket'], answer: 0 }, lab: '/projects/batcomputer/cpu/gpu/' }
    ]
  },
  {
    id: 5,
    title: 'Advanced computing',
    lessons: [
      { id: 'ai', title: 'AI accelerators', body: 'Neural networks spend much of their time on matrix arithmetic. GPUs and tensor processors accelerate that work.', quiz: { q: 'AI image generation is dominated by…', choices: ['Parallel arithmetic', 'The keyboard', 'The power cable colour'], answer: 0 }, lab: '/projects/batcomputer/cpu/oracle/' },
      { id: 'quantum', title: 'Quantum computing', body: 'Quantum computers use qubits. Superposition means several measurement outcomes are possible. Today’s machines are research devices.', quiz: { q: 'Current quantum computers are…', choices: ['Experimental', 'Replacements for every laptop', 'Mechanical calculators'], answer: 0 }, lab: '/projects/batcomputer/cpu/oracle/' },
      { id: 'photonic', title: 'Photonic communication', body: 'Light can carry data with high bandwidth. Photonic links are used in networks and studied inside future computers.', quiz: { q: 'A photonic link carries information with…', choices: ['Light', 'Gears', 'Paper tape'], answer: 0 }, lab: '/projects/batcomputer/cpu/oracle/' },
      { id: 'neuro', title: 'Neuromorphic computing', body: 'Neuromorphic designs take inspiration from neurons and spikes. They are a research architecture, not ordinary PCs.', quiz: { q: 'Neuromorphic hardware is…', choices: ['Inspired by nervous systems', 'A type of SSD', 'A cooling method'], answer: 0 }, lab: '/projects/batcomputer/cpu/oracle/' },
      { id: 'semi', title: 'Advanced semiconductor technology', body: 'Chips are built by repeating lithography, etch, deposition, and doping. Node names are generation labels.', quiz: { q: 'A 300 mm wafer is…', choices: ['A common advanced-fab wafer size', 'The width of a transistor', 'A type of cache'], answer: 0 }, lab: '/projects/batcomputer/cpu/silicon/' }
    ]
  },
  {
    id: 6,
    title: 'Build and experiment',
    lessons: [
      { id: 'circuit', title: 'Construct a logic circuit', body: 'Open the Logic Gate Lab and wire gates until the truth table matches the challenge.', quiz: { q: 'XOR is high when inputs…', choices: ['Differ', 'Are both zero', 'Are both one'], answer: 0 }, lab: '/projects/batcomputer/cpu/logic-gates/' },
      { id: 'alu-build', title: 'Build a simple ALU', body: 'Use Build Your Own CPU to place an ALU that can add and subtract.', quiz: { q: 'An ALU that supports add and subtract can compute 5 − 3 as…', choices: ['2', '8', '15'], answer: 0 }, lab: '/projects/batcomputer/cpu/build-a-cpu/' },
      { id: 'program', title: 'Program an 8-bit CPU', body: 'Write or load a short program and watch fetch, decode, and execute.', quiz: { q: 'HLT tells the 8-bit CPU to…', choices: ['Stop', 'Add', 'Jump'], answer: 0 }, lab: '/projects/batcomputer/cpu/8-bit/' },
      { id: 'arch', title: 'Assemble a simple computer architecture', body: 'Connect clock, program counter, memory, and output so the machine can run.', quiz: { q: 'The program counter holds…', choices: ['The address of the next instruction', 'The screen colour', 'The fan speed'], answer: 0 }, lab: '/projects/batcomputer/cpu/build-a-cpu/' }
    ]
  }
];
