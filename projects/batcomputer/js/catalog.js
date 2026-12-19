/** BATCOMPUTER route map, board components, and laboratory catalogue. */

export const HUB = '/projects/batcomputer/';
export const CPU = '/projects/batcomputer/cpu/';

export const NAV = [
  { id: 'hub', title: 'BATBOARD', href: HUB },
  { id: 'architecture', title: 'Architecture', href: `${HUB}architecture/` },
  { id: 'hardware', title: 'Hardware', href: `${HUB}hardware/` },
  { id: 'cpu', title: 'CPU', href: CPU },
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
  { id: 'monitor', title: 'BATMONITOR', href: `${HUB}monitor/` },
  { id: 'studio', title: 'WAYNE LABS', href: `${HUB}studio/` },
  { id: 'simulator', title: 'Simulator', href: `${HUB}simulator/` },
  { id: 'debugger', title: 'BATDEBUG', href: `${HUB}debugger/` }
];

export const COMPONENTS = [
  {
    id: 'cpu',
    name: 'CPU',
    wayne: 'WAYNE-32',
    purpose: 'The processor fetches instructions, performs arithmetic and logic, and coordinates the rest of the machine.',
    technical: 'A CPU keeps a program counter, registers, and an ALU. Each instruction reads operands, computes a result, and writes state that later instructions depend on.',
    engineering: 'BATCOMPUTER executes WAYNE-32, a custom 32-bit teaching ISA. The existing modern 16-core exhibit remains available as a separate CPU laboratory.',
    href: CPU,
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
    href: `${HUB}gpu/`,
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
    href: `${HUB}memory/`,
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
    href: `${HUB}hardware/`,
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
    href: `${HUB}storage/`,
    exhibit: `${CPU}memory/`,
    exhibitLabel: 'Open the existing memory lab'
  },
  {
    id: 'motherboard',
    name: 'Motherboard',
    wayne: 'BATBOARD',
    purpose: 'The motherboard is the board that connects every major component.',
    technical: 'Power, clocks, addresses, data, and control signals travel across shared traces so devices can cooperate.',
    engineering: 'BATBOARD will be the internal transaction fabric for the virtual machine. The drawing on this page is an architectural map, not a live bus yet.',
    href: `${HUB}motherboard/`,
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
    href: `${HUB}memory/`,
    exhibit: `${CPU}memory/`,
    exhibitLabel: 'Open the existing memory lab'
  },
  {
    id: 'system-bus',
    name: 'System bus',
    wayne: 'BATBOARD buses',
    purpose: 'The system bus carries addresses, data, and control signals between components.',
    technical: 'The address bus selects a target. The data bus carries the payload. The control bus says whether the operation is a read, write, interrupt, or other transaction.',
    engineering: 'BATBOARD will record every transaction with source, destination, address, payload, cycle, and result. Live bus tracing begins with the hardware foundation milestone.',
    href: `${HUB}motherboard/`,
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
    href: `${HUB}display/`,
    exhibit: `${CPU}gpu/`,
    exhibitLabel: 'Open the existing GPU lab'
  },
  {
    id: 'monitor',
    name: 'Monitor',
    wayne: 'BATMONITOR',
    purpose: 'The monitor is the output device that shows the pixels produced by the machine.',
    technical: 'A display does not invent the image. It presents a framebuffer: a grid of colour values with a width, height, and refresh rate.',
    engineering: 'BATMONITOR will inspect the virtual framebuffer pixel by pixel. The monitor page is reserved; the live pixel display arrives with BAT-VISION.',
    href: `${HUB}monitor/`,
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
    href: `${HUB}hardware/`,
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
    href: `${HUB}hardware/`,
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
    href: `${HUB}audio/`,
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
    href: `${HUB}network/`,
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
    href: `${HUB}thermal/`,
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
    href: `${HUB}thermal/`,
    exhibit: `${CPU}thermal/`,
    exhibitLabel: 'Open the existing thermal lab'
  }
];

export const LABS = [
  {
    id: 'architecture',
    title: 'Architecture',
    href: `${HUB}architecture/`,
    status: 'overview',
    milestone: 1,
    summary: 'Map of the planned BATCOMPUTER machine and the CPU exhibits that already run.',
    exhibit: CPU
  },
  {
    id: 'hardware',
    title: 'Hardware inventory',
    href: `${HUB}hardware/`,
    status: 'overview',
    milestone: 1,
    summary: 'Every planned board component, with its purpose and current offline state.',
    exhibit: `${CPU}computer/`
  },
  {
    id: 'cpu',
    title: 'CPU laboratory',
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
    summary: 'Bootloader, kernel, drivers, and system calls executing on WAYNE-32.',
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
    summary: 'BATScript editor, compiler, and program execution on BATCOMPUTER.',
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
