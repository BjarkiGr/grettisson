/** BATCOMPUTER route map, board components, and laboratory catalogue. */

export const HUB = '/projects/batcomputer/';
export const CPU = '/projects/batcomputer/cpu/';

export const NAV = [
  { id: 'hub', title: 'BATBOARD', href: HUB },
  { id: 'guide', title: 'Guide', href: `${HUB}guide/` },
  { id: 'history', title: 'History', href: `${HUB}history/` },
  { id: 'components', title: 'Components', href: `${HUB}components/` },
  { id: 'architecture', title: 'Architecture', href: `${HUB}architecture/` },
  { id: 'hardware', title: 'Hardware', href: `${HUB}hardware/` },
  { id: 'cpu', title: 'CPU museum', href: CPU },
  { id: 'gpu', title: 'GPU', href: `${HUB}gpu/` },
  { id: 'memory', title: 'Memory', href: `${HUB}memory/` },
  { id: 'motherboard', title: 'Motherboard', href: `${HUB}motherboard/` },
  { id: 'storage', title: 'Storage', href: `${HUB}storage/` },
  { id: 'display', title: 'Display', href: `${HUB}display/` },
  { id: 'audio', title: 'Audio', href: `${HUB}audio/` },
  { id: 'network', title: 'Network', href: `${HUB}network/` },
  { id: 'logic', title: 'Logic', href: `${HUB}logic/` },
  { id: 'silicon', title: 'Silicon', href: `${HUB}silicon/` },
  { id: 'thermal', title: 'Thermal', href: `${HUB}thermal/` },
  { id: 'os', title: 'GOTHAM OS', href: `${HUB}os/` },
  { id: 'language', title: 'BATScript', href: `${HUB}language/` },
  { id: 'monitor', title: 'BATMONITOR', href: `${HUB}monitor/` },
  { id: 'studio', title: 'WAYNE LABS', href: `${HUB}studio/` },
  { id: 'simulator', title: 'Simulator', href: `${HUB}simulator/` },
  { id: 'debugger', title: 'BATDEBUG', href: `${HUB}debugger/` },
  { id: 'performance', title: 'Performance', href: `${HUB}performance/` }
];

export const COMPONENTS = [
  {
    id: 'cpu',
    name: 'CPU',
    wayne: 'WAYNE-32',
    purpose: 'The processor fetches instructions, performs arithmetic and logic, and coordinates the rest of the machine.',
    technical: 'A CPU keeps a program counter, registers, and an ALU. Each instruction reads operands, computes a result, and writes state that later instructions depend on.',
    engineering: 'BATCOMPUTER executes WAYNE-32, a custom 32-bit teaching ISA. The existing modern 16-core exhibit remains available as a separate CPU laboratory.',
    href: `${HUB}cpu-lab/`,
    exhibit: CPU,
    exhibitLabel: 'Open the modern CPU exhibit'
  },
  {
    id: 'gpu',
    name: 'GPU',
    wayne: 'BAT-VISION',
    purpose: 'The graphics processor turns drawing commands into pixels in video memory.',
    technical: 'A GPU accepts a command stream, writes a framebuffer, and presents frames to a display controller. Parallel arithmetic is useful because many pixels can be computed independently.',
    engineering: 'BAT-VISION owns VRAM, a command queue, and a 320×200 framebuffer. The existing GPU teaching lab still demonstrates parallel work and rasterisation.',
    href: `${HUB}component/?id=gpu`,
    exhibit: `${CPU}gpu/`,
    exhibitLabel: 'Open the existing GPU lab'
  },
  {
    id: 'ram',
    name: 'RAM',
    wayne: 'Working memory',
    purpose: 'RAM holds the running program and the data the CPU is using right now.',
    technical: 'Addresses select locations. Reads return stored values. Writes replace them. RAM is volatile: contents disappear when power is removed.',
    engineering: 'The machine has 1 MB of virtual RAM. The existing memory lab still teaches caches and the storage hierarchy.',
    href: `${HUB}component/?id=ram`,
    exhibit: `${CPU}memory/`,
    exhibitLabel: 'Open the existing memory lab'
  },
  {
    id: 'rom',
    name: 'ROM',
    wayne: 'WAYNE BIOS',
    purpose: 'ROM stores firmware that starts the machine before an operating system is loaded.',
    technical: 'On reset, the CPU begins executing from a fixed firmware address. Firmware tests hardware, finds a boot device, and transfers control to a bootloader.',
    engineering: 'WAYNE BIOS lives in 64 KB of virtual ROM and executes as WAYNE-32 instructions.',
    href: `${HUB}component/?id=rom`,
    exhibit: `${CPU}computer/`,
    exhibitLabel: 'Open the complete-computer teaching diagram'
  },
  {
    id: 'ssd',
    name: 'SSD',
    wayne: 'BATVAULT',
    purpose: 'Persistent storage keeps files and the operating system after power is removed.',
    technical: 'The CPU and OS reach storage through a controller. Files are named collections of bytes organised by a filesystem.',
    engineering: 'BATVAULT is an 8 MB virtual disk stored in this browser, separate from the visitor’s own files.',
    href: `${HUB}component/?id=batvault`,
    exhibit: `${CPU}memory/`,
    exhibitLabel: 'Open the existing memory lab'
  },
  {
    id: 'motherboard',
    name: 'Motherboard',
    wayne: 'BATBOARD',
    purpose: 'The motherboard is the board that connects every major component.',
    technical: 'Power, clocks, addresses, data, and control signals travel across shared traces so devices can cooperate.',
    engineering: 'BATBOARD is the internal transaction fabric. Every CPU, DMA, and device access is a bus transaction.',
    href: `${HUB}component/?id=batboard`,
    exhibit: `${CPU}computer/`,
    exhibitLabel: 'Open the complete-computer teaching diagram'
  },
  {
    id: 'memory-controller',
    name: 'Memory controller',
    wayne: 'BATBOARD memory path',
    purpose: 'The memory controller accepts read and write requests and returns data from RAM.',
    technical: 'A request names an address and an operation. The controller queues work, applies latency, and reports completion or error.',
    engineering: 'The memory controller tracks reads, writes, queue depth, and latency.',
    href: `${HUB}component/?id=memory-controller`,
    exhibit: `${CPU}memory/`,
    exhibitLabel: 'Open the existing memory lab'
  },
  {
    id: 'system-bus',
    name: 'System bus',
    wayne: 'BATBOARD buses',
    purpose: 'The system bus carries addresses, data, and control signals between components.',
    technical: 'The address bus selects a target. The data bus carries the payload. The control bus says whether the operation is a read, write, interrupt, or other transaction.',
    engineering: 'BATBOARD records transactions with source, destination, address, payload, cycle, and result. History is a bounded ring.',
    href: `${HUB}component/?id=batboard`,
    exhibit: `${CPU}computer/`,
    exhibitLabel: 'Open the complete-computer teaching diagram'
  },
  {
    id: 'display-controller',
    name: 'Display controller',
    wayne: 'BAT-VISION scanout',
    purpose: 'The display controller reads the framebuffer and sends pixels toward the monitor.',
    technical: 'Scanout walks video memory in raster order, converts stored colour values, and refreshes the display at a fixed rate.',
    engineering: 'The display path presents the BAT-VISION framebuffer on BATMONITOR.',
    href: `${HUB}component/?id=display-controller`,
    exhibit: `${CPU}gpu/`,
    exhibitLabel: 'Open the existing GPU lab'
  },
  {
    id: 'monitor',
    name: 'Monitor',
    wayne: 'BATMONITOR',
    purpose: 'The monitor is the output device that shows the pixels produced by the machine.',
    technical: 'A display does not invent the image. It presents a framebuffer: a grid of colour values with a width, height, and refresh rate.',
    engineering: 'BATMONITOR presents the BAT-VISION framebuffer. The architecture drawing names every block that feeds it.',
    href: `${HUB}component/?id=monitor`,
    exhibit: `${CPU}gpu/`,
    exhibitLabel: 'Open the existing GPU lab'
  },
  {
    id: 'keyboard',
    name: 'Keyboard',
    wayne: 'Virtual keyboard controller',
    purpose: 'The keyboard reports key presses to the machine.',
    technical: 'A controller stores scan events in a buffer and raises an interrupt so software can read them.',
    engineering: 'Visitor keystrokes enter only through this virtual device. Guest programs do not read the browser page directly.',
    href: `${HUB}component/?id=keyboard`,
    exhibit: `${CPU}computer/`,
    exhibitLabel: 'Open the complete-computer teaching diagram'
  },
  {
    id: 'mouse',
    name: 'Mouse',
    wayne: 'Virtual mouse controller',
    purpose: 'The mouse reports pointer position and button state.',
    technical: 'Movement and clicks become device events. The operating system reads those events and updates the pointer.',
    engineering: 'The mouse controller feeds GOTHAM OS with position and button state.',
    href: `${HUB}component/?id=mouse`,
    exhibit: `${CPU}computer/`,
    exhibitLabel: 'Open the complete-computer teaching diagram'
  },
  {
    id: 'audio',
    name: 'Audio controller',
    wayne: 'Audio device',
    purpose: 'The audio controller turns digital requests into sound.',
    technical: 'Software names a frequency, waveform, volume, and duration. The device generates samples for that request.',
    engineering: 'Guest programs request tones through the operating system. Playback starts after a visitor gesture.',
    href: `${HUB}component/?id=audio`,
    exhibit: null,
    exhibitLabel: null
  },
  {
    id: 'network',
    name: 'Network adapter',
    wayne: 'Isolated NIC',
    purpose: 'The network adapter sends and receives packets.',
    technical: 'Packets carry source and destination addresses plus a payload. Queues hold frames until software or the wire is ready.',
    engineering: 'The adapter stays on an isolated internal network. Guest programs do not receive unrestricted internet access.',
    href: `${HUB}component/?id=network`,
    exhibit: `${CPU}computer/`,
    exhibitLabel: 'Open the complete-computer teaching diagram'
  },
  {
    id: 'power',
    name: 'Power controller',
    wayne: 'Power model',
    purpose: 'The power controller brings rails up and reports estimated consumption.',
    technical: 'Digital parts draw more power when they switch more often. Firmware sequences reset so devices start in a known order.',
    engineering: 'BATCOMPUTER uses a deterministic educational power model. Values are simulated.',
    href: `${HUB}component/?id=power`,
    exhibit: `${CPU}thermal/`,
    exhibitLabel: 'Open the existing thermal lab'
  },
  {
    id: 'cooling',
    name: 'Cooling system',
    wayne: 'Thermal model',
    purpose: 'Cooling moves heat away from the CPU and GPU so they can keep running.',
    technical: 'Temperature rises with load and falls with cooling. If a threshold is crossed, hardware may throttle to protect itself.',
    engineering: 'The thermal model is deterministic and simulated. The existing thermal lab still demonstrates a simplified teaching model.',
    href: `${HUB}component/?id=cooling`,
    exhibit: `${CPU}thermal/`,
    exhibitLabel: 'Open the existing thermal lab'
  },
  {
    id: 'timer',
    name: 'Timer',
    wayne: 'System timer',
    purpose: 'The timer counts machine steps and raises interrupt 0.',
    technical: 'A period register selects how often the timer fires. The kernel handler increments a tick counter in RAM.',
    engineering: 'The timer is memory-mapped at 0x00F03000 and starts after GOTHAM OS reaches stage 3.',
    href: `${HUB}component/?id=timer`,
    exhibit: `${HUB}os/`,
    exhibitLabel: 'Open the GOTHAM OS manual'
  },
  {
    id: 'irq',
    name: 'Interrupt controller',
    wayne: 'IRQ controller',
    purpose: 'The interrupt controller collects device requests and delivers them to WAYNE-32.',
    technical: 'Pending and mask registers live at 0x00F07000. BIOS stubs dispatch vectors 0 through 5.',
    engineering: 'GOTHAM OS installs kernel handlers at 0x00010100. User mode sees interrupts only when the interrupt flag allows them.',
    href: `${HUB}component/?id=irq`,
    exhibit: `${HUB}os/`,
    exhibitLabel: 'Open the GOTHAM OS manual'
  },
  {
    id: 'dma',
    name: 'DMA controller',
    wayne: 'DMA',
    purpose: 'DMA copies blocks of bytes without a CPU instruction per byte.',
    technical: 'A job names a source address, destination address, and length. The controller moves up to 64 bytes per machine step.',
    engineering: 'WAYNE BIOS uses DMA to copy the boot sector from the scratch buffer to 0x00020000.',
    href: `${HUB}component/?id=dma`,
    exhibit: `${HUB}motherboard/`,
    exhibitLabel: 'Open the motherboard laboratory'
  },
  {
    id: 'vram',
    name: 'Graphics memory',
    wayne: 'BAT-VRAM',
    purpose: 'VRAM holds the colour values that BAT-VISION is drawing.',
    technical: 'The back buffer is the drawing surface. PRESENT copies it to the front buffer that the monitor scans.',
    engineering: 'BAT-VRAM is 512 KB. The installed desktop is 320×200 RGBA.',
    href: `${HUB}component/?id=vram`,
    exhibit: `${HUB}monitor/`,
    exhibitLabel: 'Open BATMONITOR'
  },
  {
    id: 'system',
    name: 'System control',
    wayne: 'Boot stage register',
    purpose: 'System control records the boot stage and enables interrupts.',
    technical: 'Offset 0 stores the stage. Offset 4 sets the interrupt flag. Offset 8 reads CPU cycles.',
    engineering: 'BIOS, the bootloader, and the kernel write stages 1 through 4 here.',
    href: `${HUB}component/?id=system`,
    exhibit: `${HUB}architecture/`,
    exhibitLabel: 'Open the architecture drawing'
  },
  {
    id: 'storage-controller',
    name: 'Storage controller',
    wayne: 'BATVAULT controller',
    purpose: 'The storage controller moves 512-byte sectors between BATVAULT and RAM.',
    technical: 'Software writes an LBA, a buffer address, and a command. The controller reports busy until the sector transfer finishes.',
    engineering: 'WAYNE BIOS reads sector 0 through this controller before DMA copies the boot sector.',
    href: `${HUB}component/?id=storage-controller`,
    exhibit: `${HUB}storage/`,
    exhibitLabel: 'Open the storage laboratory'
  },
  {
    id: 'address-bus',
    name: 'Address bus',
    wayne: 'BATBOARD address field',
    purpose: 'The address field selects which device and location a transaction targets.',
    technical: 'Each BATBOARD transaction carries a 32-bit address. Decode maps that address to RAM, ROM, or an MMIO device.',
    engineering: 'The address bus is a field of each recorded transaction, not a separate wire model.',
    href: `${HUB}component/?id=address-bus`,
    exhibit: `${HUB}motherboard/`,
    exhibitLabel: 'Open the motherboard laboratory'
  },
  {
    id: 'data-bus',
    name: 'Data bus',
    wayne: 'BATBOARD data field',
    purpose: 'The data field carries the payload of a read or write.',
    technical: 'A transaction names a size and a payload. The destination returns the read result on the same path.',
    engineering: 'The data bus is a field of each recorded transaction, not a separate wire model.',
    href: `${HUB}component/?id=data-bus`,
    exhibit: `${HUB}motherboard/`,
    exhibitLabel: 'Open the motherboard laboratory'
  },
  {
    id: 'control-bus',
    name: 'Control bus',
    wayne: 'BATBOARD control field',
    purpose: 'The control field says whether a transaction is a read or a write.',
    technical: 'Source, operation, and destination identify who started the transfer and who must answer.',
    engineering: 'The control bus is a field of each recorded transaction, not a separate wire model.',
    href: `${HUB}component/?id=control-bus`,
    exhibit: `${HUB}motherboard/`,
    exhibitLabel: 'Open the motherboard laboratory'
  },
  {
    id: 'clock',
    name: 'Clock',
    wayne: 'Instruction clock',
    purpose: 'The clock counts WAYNE-32 instruction steps.',
    technical: 'Each retired instruction advances the cycle counter used by timers, telemetry, and laboratories.',
    engineering: 'BATCOMPUTER clocks the virtual CPU in instruction steps. It is not a physical oscillator model.',
    href: `${HUB}component/?id=clock`,
    exhibit: `${HUB}cpu-lab/`,
    exhibitLabel: 'Open the WAYNE-32 laboratory'
  },
  {
    id: 'bus-controller',
    name: 'Bus controller',
    wayne: 'BATBOARD decode',
    purpose: 'The bus controller routes each transaction to the matching device.',
    technical: 'Address decode selects RAM, ROM, BATVAULT, or an MMIO window. Unmapped addresses fail.',
    engineering: 'BATBOARD records the route, result, and cycle of every completed transaction.',
    href: `${HUB}component/?id=bus-controller`,
    exhibit: `${HUB}motherboard/`,
    exhibitLabel: 'Open the motherboard laboratory'
  },
  {
    id: 'fan',
    name: 'Fan controller',
    wayne: 'Cooler setting',
    purpose: 'The fan view follows the simulated cooler setting.',
    technical: 'There is no separate physical fan device. The cooler value belongs to the PowerThermal model.',
    engineering: 'Fan activity is the cooler field of the installed power and thermal model.',
    href: `${HUB}component/?id=fan`,
    exhibit: `${HUB}thermal/`,
    exhibitLabel: 'Open the thermal laboratory'
  },
  {
    id: 'framebuffer',
    name: 'Framebuffer',
    wayne: 'BAT-VISION front and back buffers',
    purpose: 'The framebuffer holds the pixels the monitor presents.',
    technical: 'Drawing writes the back buffer. PRESENT copies it to the front buffer.',
    engineering: 'The installed desktop is 320×200 RGBA32.',
    href: `${HUB}component/?id=framebuffer`,
    exhibit: `${HUB}monitor/`,
    exhibitLabel: 'Open BATMONITOR'
  }
];

export const LABS = [
  {
    id: 'guide',
    title: 'User guide',
    href: `${HUB}guide/`,
    status: 'overview',
    milestone: 1,
    summary: 'Simple steps for POWER ON, GOTHAM OS, laboratories, and component drawings.',
    exhibit: HUB
  },
  {
    id: 'history',
    title: 'Version history',
    href: `${HUB}history/`,
    status: 'overview',
    milestone: 1,
    summary: 'Every BATCOMPUTER release, from the CPU museum through the current site version.',
    exhibit: HUB
  },
  {
    id: 'components',
    title: 'Component visuals',
    href: `${HUB}components/`,
    status: 'live',
    milestone: 5,
    summary: 'A drawing of every installed component, with live state after POWER ON.',
    exhibit: `${HUB}architecture/`
  },
  {
    id: 'architecture',
    title: 'Architecture',
    href: `${HUB}architecture/`,
    status: 'overview',
    milestone: 1,
    summary: 'Complete drawing of hardware, firmware, GOTHAM OS, BATScript, memory, and device registers.',
    exhibit: CPU
  },
  {
    id: 'hardware',
    title: 'Hardware inventory',
    href: `${HUB}hardware/`,
    status: 'overview',
    milestone: 1,
    summary: 'Every BATBOARD component, with its purpose and laboratory link.',
    exhibit: `${CPU}computer/`
  },
  {
    id: 'cpu-lab',
    title: 'WAYNE-32 laboratory',
    href: `${HUB}cpu-lab/`,
    status: 'live',
    milestone: 1,
    summary: 'Live WAYNE-32 fetch, decode, ALU, and the 16 architectural registers of the running machine.',
    exhibit: CPU
  },
  {
    id: 'cpu',
    title: 'CPU museum',
    href: CPU,
    status: 'live',
    milestone: 1,
    summary: 'The existing CPU museum: modern 16-core die, 8-bit breadboard, PROJECT ORACLE, and Inside the Computer.',
    exhibit: CPU
  },
  {
    id: 'gpu',
    title: 'GPU LAB',
    href: `${HUB}gpu/`,
    status: 'live',
    milestone: 4,
    summary: 'BAT-VISION command processing, VRAM, and framebuffer output.',
    exhibit: `${CPU}gpu/`
  },
  {
    id: 'memory',
    title: 'MEMORY LAB',
    href: `${HUB}memory/`,
    status: 'live',
    milestone: 2,
    summary: 'Registers, RAM, latency, and the planned memory controller.',
    exhibit: `${CPU}memory/`
  },
  {
    id: 'motherboard',
    title: 'MOTHERBOARD LAB',
    href: `${HUB}motherboard/`,
    status: 'live',
    milestone: 2,
    summary: 'BATBOARD buses, controllers, and data pathways.',
    exhibit: `${CPU}computer/`
  },
  {
    id: 'storage',
    title: 'STORAGE LAB',
    href: `${HUB}storage/`,
    status: 'live',
    milestone: 3,
    summary: 'BATVAULT sectors, files, and persistence.',
    exhibit: `${CPU}memory/`
  },
  {
    id: 'display',
    title: 'DISPLAY LAB',
    href: `${HUB}display/`,
    status: 'live',
    milestone: 4,
    summary: 'Colour, resolution, framebuffers, and refresh.',
    exhibit: `${CPU}gpu/`
  },
  {
    id: 'audio',
    title: 'AUDIO LAB',
    href: `${HUB}audio/`,
    status: 'live',
    milestone: 3,
    summary: 'Digital audio, sampling, and tone generation.',
    exhibit: null
  },
  {
    id: 'network',
    title: 'NETWORK LAB',
    href: `${HUB}network/`,
    status: 'live',
    milestone: 3,
    summary: 'Packets, addressing, and the isolated virtual network.',
    exhibit: `${CPU}computer/`
  },
  {
    id: 'logic',
    title: 'LOGIC LAB',
    href: `${HUB}logic/`,
    status: 'live',
    milestone: 9,
    summary: 'Gates, binary arithmetic, adders, and ALUs.',
    exhibit: `${CPU}logic-gates/`
  },
  {
    id: 'silicon',
    title: 'SILICON LAB',
    href: `${HUB}silicon/`,
    status: 'live',
    milestone: 9,
    summary: 'Transistors, fabrication, and packaging.',
    exhibit: `${CPU}silicon/`
  },
  {
    id: 'thermal',
    title: 'THERMAL LAB',
    href: `${HUB}thermal/`,
    status: 'live',
    milestone: 9,
    summary: 'Heat, cooling, power, and throttling.',
    exhibit: `${CPU}thermal/`
  },
  {
    id: 'os',
    title: 'GOTHAM OS',
    href: `${HUB}os/`,
    status: 'live',
    milestone: 5,
    summary: 'Boot stages, kernel memory, interrupts, system calls, desktop, and shell.',
    exhibit: `${CPU}computer/`
  },
  {
    id: 'monitor',
    title: 'BATMONITOR',
    href: `${HUB}monitor/`,
    status: 'live',
    milestone: 4,
    summary: 'Pixel-level inspection of the virtual framebuffer.',
    exhibit: `${CPU}gpu/`
  },
  {
    id: 'studio',
    title: 'WAYNE LABS',
    href: `${HUB}studio/`,
    status: 'live',
    milestone: 7,
    summary: 'BATScript editor, compiler, and program execution. The language manual is separate.',
    exhibit: `${CPU}code-to-silicon/`
  },
  {
    id: 'simulator',
    title: 'Simulator',
    href: `${HUB}simulator/`,
    status: 'live',
    milestone: 8,
    summary: 'Live architecture, signal, and component views of the running machine.',
    exhibit: CPU
  },
  {
    id: 'language',
    title: 'BATScript manual',
    href: `${HUB}language/`,
    status: 'live',
    milestone: 7,
    summary: 'Syntax, values, statements, operators, functions, builtins, and compilation to WAYNE-32.',
    exhibit: `${HUB}studio/`
  },
  {
    id: 'debugger',
    title: 'BATDEBUG',
    href: `${HUB}debugger/`,
    status: 'live',
    milestone: 8,
    summary: 'Freeze the virtual computer and inspect CPU, memory, devices, and bus traffic.',
    exhibit: CPU
  }
];

export function componentById(id) {
  return COMPONENTS.find((item) => item.id === id) || COMPONENTS[0];
}

export function labById(id) {
  return LABS.find((item) => item.id === id) || null;
}
