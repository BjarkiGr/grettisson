/** Researched milestones. Dates are the commonly cited years, not invented events. */

export const ERAS = [
  {
    id: 'mechanical',
    title: 'Mechanical calculating machines',
    items: [
      {
        year: '1642',
        title: 'Pascaline',
        people: 'Blaise Pascal',
        machine: 'Pascaline',
        changed: 'A geared adding machine that carried digits mechanically.',
        mattered: 'Showed that arithmetic could be performed by a designed mechanism rather than by hand alone.',
        tech: 'Interlocking wheels and a carry mechanism. Each wheel represented a decimal digit.'
      },
      {
        year: '1673',
        title: 'Stepped reckoner',
        people: 'Gottfried Wilhelm Leibniz',
        machine: 'Stepped reckoner',
        changed: 'A machine intended to add, subtract, multiply, and divide.',
        mattered: 'Extended mechanical calculation beyond addition and subtraction.',
        tech: 'A stepped drum, later called a Leibniz wheel, selected how far a counter advanced.'
      },
      {
        year: '1837',
        title: 'Analytical Engine design',
        people: 'Charles Babbage; Ada Lovelace later published notes on the design',
        machine: 'Analytical Engine (never completed in Babbage’s lifetime)',
        changed: 'A proposed general-purpose mechanical computer with a mill, store, and punched-card control.',
        mattered: 'Separated program from machine and anticipated later stored-program ideas.',
        tech: 'Mechanical logic, conditional branching in the design, and punched cards inspired by Jacquard looms.'
      }
    ]
  },
  {
    id: 'ideas',
    title: 'Early programmable computing ideas',
    items: [
      {
        year: '1843',
        title: 'Lovelace’s notes',
        people: 'Ada Lovelace',
        machine: 'Notes on the Analytical Engine',
        changed: 'A published account of how a machine could follow a sequence of operations, including a method for Bernoulli numbers.',
        mattered: 'Treated the engine as a symbol manipulator, not only a calculator.',
        tech: 'Algorithmic description of operations the Analytical Engine was designed to perform.'
      },
      {
        year: '1854',
        title: 'Boolean algebra',
        people: 'George Boole',
        machine: 'An Investigation of the Laws of Thought',
        changed: 'Logic was expressed as algebra over true and false values.',
        mattered: 'Later engineers used Boolean operations as the language of digital circuits.',
        tech: 'AND, OR, and NOT as algebraic operations.'
      },
      {
        year: '1936',
        title: 'Turing machine',
        people: 'Alan Turing',
        machine: 'On Computable Numbers',
        changed: 'A mathematical model of computation with a tape, symbols, and a finite set of states.',
        mattered: 'Defined what it means for a procedure to be computable.',
        tech: 'A hypothetical machine, not a constructed electronic computer.'
      }
    ]
  },
  {
    id: 'electronic',
    title: 'Early electronic computers',
    items: [
      {
        year: '1941',
        title: 'Z3',
        people: 'Konrad Zuse',
        machine: 'Z3',
        changed: 'A programmable electromechanical computer using binary floating-point arithmetic.',
        mattered: 'One of the first working programmable computing machines.',
        tech: 'Telephone relays, binary numbers, and punched-tape programs.'
      },
      {
        year: '1943–1945',
        title: 'Colossus',
        people: 'Tommy Flowers and colleagues at Bletchley Park',
        machine: 'Colossus',
        changed: 'A large electronic machine built for wartime codebreaking.',
        mattered: 'Showed that vacuum-tube electronics could process information at high speed.',
        tech: 'Vacuum tubes and paper-tape input. It was specialised, not a general stored-program computer.'
      },
      {
        year: '1945',
        title: 'ENIAC',
        people: 'J. Presper Eckert, John Mauchly, and the ENIAC team; programmers including Kay McNulty, Betty Jennings, Betty Snyder, Marlyn Meltzer, Fran Bilas, and Ruth Lichterman',
        machine: 'ENIAC',
        changed: 'A general-purpose electronic computer programmed by cables and switches.',
        mattered: 'Demonstrated large-scale electronic calculation.',
        tech: 'About 18,000 vacuum tubes. Early programming was physical rewiring, not a stored program.'
      },
      {
        year: '1948',
        title: 'Manchester Baby',
        people: 'Frederic Williams, Tom Kilburn, and Geoff Tootill',
        machine: 'Small-Scale Experimental Machine',
        changed: 'Ran a stored program from electronic memory.',
        mattered: 'A landmark demonstration of the stored-program concept in hardware.',
        tech: 'Williams-Kilburn tube memory.'
      }
    ]
  },
  {
    id: 'transistor',
    title: 'Transistor computers',
    items: [
      {
        year: '1947',
        title: 'Point-contact transistor',
        people: 'John Bardeen, Walter Brattain, and William Shockley at Bell Labs',
        machine: 'First transistor',
        changed: 'A solid-state device that could amplify and switch without a vacuum tube.',
        mattered: 'Made smaller, cooler, and more reliable computers possible.',
        tech: 'Semiconductor junctions controlling current with a third terminal.'
      },
      {
        year: '1950s',
        title: 'Transistorised computers',
        people: 'Many industrial and university teams',
        machine: 'Examples include the TX-0 and later commercial transistor machines',
        changed: 'Computers moved from tubes toward discrete transistors.',
        mattered: 'Improved reliability and reduced power compared with tube machines.',
        tech: 'Individual transistors soldered into logic circuits.'
      }
    ]
  },
  {
    id: 'ic',
    title: 'Integrated circuits',
    items: [
      {
        year: '1958–1959',
        title: 'Integrated circuit',
        people: 'Jack Kilby at Texas Instruments; Robert Noyce at Fairchild independently developed a practical planar IC',
        machine: 'Early integrated circuits',
        changed: 'Multiple devices were fabricated on one piece of semiconductor.',
        mattered: 'Opened the path to dense, manufacturable digital chips.',
        tech: 'Planar processing, photolithography, and on-chip interconnect.'
      }
    ]
  },
  {
    id: 'micro',
    title: 'Microprocessors',
    items: [
      {
        year: '1971',
        title: 'Intel 4004',
        people: 'Federico Faggin, Ted Hoff, Stanley Mazor, and Masatoshi Shima at Intel, for Busicom',
        machine: 'Intel 4004',
        changed: 'A commercial microprocessor placed a CPU on a single chip.',
        mattered: 'Made programmable computing cheap enough for calculators and later personal machines.',
        tech: '4-bit architecture, about 2,300 transistors.'
      }
    ]
  },
  {
    id: 'pc',
    title: 'Personal computers',
    items: [
      {
        year: '1977',
        title: 'Mass-market personal computers',
        people: 'Teams at Apple, Commodore, and Tandy among others',
        machine: 'Apple II, Commodore PET, TRS-80',
        changed: 'Complete computers became products for homes, schools, and small offices.',
        mattered: 'Computing left the machine room.',
        tech: 'Microprocessors, ROM BASIC, keyboards, and cassette or floppy storage.'
      },
      {
        year: '1981',
        title: 'IBM PC',
        people: 'IBM',
        machine: 'IBM Personal Computer 5150',
        changed: 'An open-enough architecture that many compatible machines followed.',
        mattered: 'Standardised a large part of the personal-computer market.',
        tech: 'Intel 8088, expansion slots, and PC DOS.'
      }
    ]
  },
  {
    id: 'gui',
    title: 'Graphical computing',
    items: [
      {
        year: '1973 / 1984',
        title: 'From Xerox Alto to Macintosh',
        people: 'Xerox PARC researchers; later Apple’s Macintosh team',
        machine: 'Xerox Alto; Apple Macintosh',
        changed: 'Bitmapped displays, windows, and pointing devices became central to personal computing.',
        mattered: 'Made computers usable without memorising command languages.',
        tech: 'Framebuffer graphics and event-driven software.'
      }
    ]
  },
  {
    id: 'multicore',
    title: 'Multicore processors',
    items: [
      {
        year: '2005',
        title: 'Mainstream multicore CPUs',
        people: 'AMD and Intel among others',
        machine: 'Examples include AMD Athlon 64 X2 and Intel Pentium D',
        changed: 'Consumer processors began shipping with more than one CPU core on a chip.',
        mattered: 'Performance growth relied more on parallelism as clock speeds stopped rising so quickly.',
        tech: 'Multiple cores sharing caches and memory controllers.'
      }
    ]
  },
  {
    id: 'gpu',
    title: 'GPUs and parallel computing',
    items: [
      {
        year: '1999–2007',
        title: 'Programmable GPUs and CUDA',
        people: 'NVIDIA, ATI/AMD, and the graphics industry; NVIDIA released CUDA in 2007',
        machine: 'Programmable graphics processors',
        changed: 'GPUs became programmable parallel processors, not only fixed-function graphics chips.',
        mattered: 'Large data-parallel workloads could run efficiently outside the CPU.',
        tech: 'Many small cores, wide memory buses, and later general-purpose GPU programming.'
      }
    ]
  },
  {
    id: 'ai',
    title: 'Modern AI accelerators',
    items: [
      {
        year: '2010s',
        title: 'Deep-learning hardware',
        people: 'Industry and research groups using GPUs, TPUs, and other accelerators',
        machine: 'GPU clusters and tensor processors',
        changed: 'Matrix-heavy neural-network training and inference drove specialised hardware.',
        mattered: 'Made large learned models practical to train and deploy.',
        tech: 'Dense matrix units, high-bandwidth memory, and reduced-precision arithmetic.'
      }
    ]
  },
  {
    id: 'quantum',
    title: 'Quantum computing research',
    items: [
      {
        year: '1980s–present',
        title: 'Quantum information',
        people: 'Richard Feynman, David Deutsch, Peter Shor, Lov Grover, and many experimental groups',
        machine: 'Laboratory quantum processors',
        changed: 'Researchers began building devices that use qubits, superposition, and entanglement.',
        mattered: 'Some problems may eventually be solved differently than on classical machines. Today’s devices remain experimental.',
        tech: 'Qubits, quantum gates, and error-prone physical implementations. Not a replacement for ordinary computers.'
      }
    ]
  },
  {
    id: 'emerging',
    title: 'Emerging computing architectures',
    items: [
      {
        year: 'Present research',
        title: 'Photonic, neuromorphic, and other experiments',
        people: 'University and industrial research groups',
        machine: 'Laboratory prototypes',
        changed: 'Researchers explore light-based interconnects, brain-inspired circuits, and other models.',
        mattered: 'These are active research directions. They are not established replacements for classical computers.',
        tech: 'See Project Oracle for clearly labelled concept models of these ideas.'
      }
    ]
  }
];
