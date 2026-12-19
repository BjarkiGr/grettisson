/** Everyday scenarios as inspectable system sequences. */

export const SCENARIOS = [
  {
    id: 'browser',
    title: 'Opening a web browser',
    steps: [
      { title: 'The operating system receives the request', parts: ['cpu', 'ram'], detail: 'A click becomes an OS request to start a program.' },
      { title: 'Storage provides the application files', parts: ['ssd', 'ram'], detail: 'The browser executable and libraries are read from persistent storage.' },
      { title: 'Data is loaded into memory', parts: ['ram', 'cpu'], detail: 'RAM holds the running program so the CPU can fetch instructions quickly.' },
      { title: 'The CPU executes instructions', parts: ['cpu'], detail: 'The processor runs the startup code: fetch, decode, execute.' },
      { title: 'The GPU renders the interface', parts: ['gpu', 'ram'], detail: 'Windows, text, and icons become pixels.' },
      { title: 'The display presents the result', parts: ['gpu', 'display'], detail: 'The framebuffer is scanned out to the screen.' }
    ]
  },
  {
    id: 'website',
    title: 'Visiting a website',
    steps: [
      { title: 'The browser asks the network for a page', parts: ['cpu', 'net'], detail: 'A URL becomes a DNS lookup and an HTTP request.' },
      { title: 'Packets arrive through the network interface', parts: ['net', 'ram'], detail: 'Incoming data is copied into memory.' },
      { title: 'The CPU parses HTML, CSS, and scripts', parts: ['cpu', 'ram'], detail: 'The page is turned into a document the browser can draw.' },
      { title: 'The GPU composites the page', parts: ['gpu'], detail: 'Layout results become pixels.' },
      { title: 'The display shows the site', parts: ['display'], detail: 'You see the finished frame.' }
    ]
  },
  {
    id: 'video',
    title: 'Watching a video',
    steps: [
      { title: 'Compressed video is read or received', parts: ['ssd', 'net', 'ram'], detail: 'Frames arrive as encoded data, not raw pixels.' },
      { title: 'The CPU and GPU decode frames', parts: ['cpu', 'gpu'], detail: 'Decoding reconstructs images from the compressed stream.' },
      { title: 'Audio samples are prepared', parts: ['cpu', 'ram'], detail: 'Sound is decoded and buffered.' },
      { title: 'The display and speakers present the result', parts: ['display', 'gpu'], detail: 'Timed frames and audio leave the machine together.' }
    ]
  },
  {
    id: 'game',
    title: 'Playing a video game',
    steps: [
      { title: 'The CPU updates game state', parts: ['cpu', 'ram'], detail: 'Input, physics, and AI run as instructions.' },
      { title: 'The GPU draws the scene', parts: ['gpu', 'ram'], detail: 'Geometry is transformed, rasterised, and shaded.' },
      { title: 'Storage streams assets as needed', parts: ['ssd', 'ram'], detail: 'Textures and levels move into memory.' },
      { title: 'The display shows the new frame', parts: ['display'], detail: 'The player sees the rendered result.' }
    ]
  },
  {
    id: 'ai',
    title: 'Generating an AI image',
    steps: [
      { title: 'The prompt is tokenised', parts: ['cpu', 'ram'], detail: 'Text becomes numbers a model can read.' },
      { title: 'Weights are loaded into memory', parts: ['ssd', 'ram', 'gpu'], detail: 'Large models usually live in RAM and GPU memory.' },
      { title: 'The GPU runs many matrix operations', parts: ['gpu'], detail: 'Image generation is dominated by parallel arithmetic.' },
      { title: 'The finished image is displayed or stored', parts: ['gpu', 'display', 'ssd'], detail: 'Pixels are shown and optionally written to a file.' }
    ]
  },
  {
    id: 'download',
    title: 'Downloading a file',
    steps: [
      { title: 'The network interface receives packets', parts: ['net'], detail: 'The file arrives in pieces.' },
      { title: 'The CPU checks and reassembles data', parts: ['cpu', 'ram'], detail: 'Packets are ordered and verified.' },
      { title: 'The completed file is written to storage', parts: ['ram', 'ssd'], detail: 'Persistent storage keeps the file after power-off.' }
    ]
  },
  {
    id: 'music',
    title: 'Playing music',
    steps: [
      { title: 'The audio file is read', parts: ['ssd', 'ram'], detail: 'Compressed or raw samples enter memory.' },
      { title: 'The CPU decodes and mixes samples', parts: ['cpu'], detail: 'Audio becomes a stream of amplitudes.' },
      { title: 'The output device plays the sound', parts: ['io'], detail: 'A DAC turns numbers into a signal for speakers or headphones.' }
    ]
  },
  {
    id: 'compress',
    title: 'Compressing a folder',
    steps: [
      { title: 'Files are read from storage', parts: ['ssd', 'ram'], detail: 'The compressor needs the original bytes.' },
      { title: 'The CPU searches for repeated patterns', parts: ['cpu'], detail: 'Compression is mostly calculation and bookkeeping.' },
      { title: 'The smaller archive is written back', parts: ['ram', 'ssd'], detail: 'The result is stored as a new file.' }
    ]
  },
  {
    id: 'calc',
    title: 'Running a calculation',
    steps: [
      { title: 'The program is loaded into RAM', parts: ['ssd', 'ram'], detail: 'Instructions and numbers become reachable by the CPU.' },
      { title: 'The CPU fetches and executes arithmetic', parts: ['cpu'], detail: 'The ALU adds, multiplies, or compares values.' },
      { title: 'The result is written to memory or the display', parts: ['ram', 'display'], detail: 'The answer becomes visible or stored.' }
    ]
  }
];

export function scenarioById(id) {
  return SCENARIOS.find((item) => item.id === id) || SCENARIOS[0];
}
