/** Complete-computer component model and boot/load scenarios. */

export const COMPONENTS = [
  { id: 'cpu', name: 'CPU', does: 'Fetches and executes instructions.', needs: 'Every program is a sequence of CPU operations.', talks: 'Reads RAM, talks to the chipset, and sends work to the GPU.', active: 'Pipelines retire instructions and caches fill.', missing: 'The machine cannot run programs.' },
  { id: 'gpu', name: 'GPU', does: 'Draws images and accelerates parallel workloads.', needs: 'Displays and many modern apps need fast pixel or matrix work.', talks: 'Receives commands from the CPU and reads graphics memory.', active: 'Frames or compute kernels are processed.', missing: 'The system may fall back to slower CPU graphics, or show nothing if no display path exists.' },
  { id: 'board', name: 'Motherboard', does: 'Connects every major part.', needs: 'Power, data, and control signals need a shared board.', talks: 'Chipset links CPU, RAM, storage, and expansion devices.', active: 'Buses carry addresses and data.', missing: 'Components cannot communicate.' },
  { id: 'ram', name: 'RAM', does: 'Holds running programs and working data.', needs: 'The CPU needs fast writable memory.', talks: 'Serves loads and stores from the CPU and devices.', active: 'Addresses select locations; data returns or is written.', missing: 'The computer cannot keep a running program in working memory.' },
  { id: 'ssd', name: 'SSD', does: 'Stores files and the operating system.', needs: 'Programs must survive power-off.', talks: 'The OS reads and writes blocks through a storage controller.', active: 'Pages move between flash and RAM.', missing: 'There is nowhere persistent to load the system from.' },
  { id: 'psu', name: 'Power supply', does: 'Converts wall power into stable DC rails.', needs: 'Every chip needs regulated voltage.', talks: 'Delivers power; the motherboard sequences startup.', active: 'Rails come up and devices leave reset.', missing: 'Nothing starts.' },
  { id: 'cool', name: 'Cooling system', does: 'Moves heat away from the CPU and GPU.', needs: 'Silicon must stay within a safe temperature.', talks: 'Fans or pumps respond to thermal sensors.', active: 'Heat leaves the die through the cooler.', missing: 'The processor will throttle or shut down to protect itself.' },
  { id: 'net', name: 'Network interface', does: 'Sends and receives packets.', needs: 'Internet and local networks need a hardware endpoint.', talks: 'DMA moves packets to and from RAM.', active: 'Frames arrive and leave.', missing: 'The computer is isolated from the network.' },
  { id: 'usb', name: 'USB and peripheral controllers', does: 'Connect keyboards, mice, drives, and other devices.', needs: 'People and extra hardware need a standard port.', talks: 'The controller reports devices to the OS.', active: 'Input events and device data move through the controller.', missing: 'Those peripherals cannot talk to the system.' }
];

export const SCENARIOS = {
  boot: [
    { title: 'Power delivery', parts: ['psu', 'board'], detail: 'The supply raises voltage rails and the board releases reset.' },
    { title: 'Firmware initialisation', parts: ['cpu', 'board', 'ram'], detail: 'Firmware tests hardware and prepares memory.' },
    { title: 'Hardware detection', parts: ['cpu', 'ssd', 'gpu', 'usb', 'net'], detail: 'Devices are identified and made ready.' },
    { title: 'Operating system startup', parts: ['ssd', 'ram', 'cpu', 'gpu'], detail: 'The OS is loaded from storage into RAM and begins running.' }
  ],
  open: [
    { title: 'The OS receives the launch request', parts: ['cpu', 'ram'], detail: 'A program start is an operating-system action.' },
    { title: 'Files are read from storage', parts: ['ssd'], detail: 'The executable and libraries come from the SSD.' },
    { title: 'The program is placed in RAM', parts: ['ram'], detail: 'The CPU can now fetch those instructions.' },
    { title: 'The CPU executes the program', parts: ['cpu'], detail: 'Fetch, decode, and execute begin.' }
  ],
  game: [
    { title: 'The CPU updates the game', parts: ['cpu', 'ram'], detail: 'Input and simulation run on the processor.' },
    { title: 'Assets stream from storage', parts: ['ssd', 'ram'], detail: 'Textures and levels move into memory.' },
    { title: 'The GPU renders a frame', parts: ['gpu'], detail: 'The scene becomes pixels.' },
    { title: 'The frame is shown', parts: ['gpu'], detail: 'The display path presents the image.' }
  ],
  download: [
    { title: 'Packets arrive', parts: ['net'], detail: 'The network interface receives the file in pieces.' },
    { title: 'The CPU reassembles the data', parts: ['cpu', 'ram'], detail: 'Bytes are ordered in memory.' },
    { title: 'The file is written to storage', parts: ['ssd'], detail: 'The SSD keeps the download after power-off.' }
  ]
};

export function componentById(id) {
  return COMPONENTS.find((item) => item.id === id) || COMPONENTS[0];
}
