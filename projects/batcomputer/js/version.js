/** Public BATCOMPUTER site version. Bump this when shipping a visible release. */

export const VERSION = '1.6.3';
export const VERSION_LABEL = `v${VERSION}`;

export const VERSION_HISTORY = [
  {
    version: '1.6.3',
    date: '20 Dec 2026',
    title: 'Version history',
    request: 'Can you also add a version history to the computer? Just look at previous requests on here from the start.',
    changes: [
      'Added this version history page, linked from the version badge on every BATCOMPUTER page.',
      'GOTHAM Terminal now accepts VERSION and prints the current site version.'
    ]
  },
  {
    version: '1.6.2',
    date: '20 Dec 2026',
    title: 'Hard reset and long-run freeze',
    request: 'computer freezes after its been running a while. Need a hard reset button that clears everything from local cache or whatever. Also a few bugs in the OS',
    changes: [
      'Stopped rebuilding every application buffer on every instruction, and stopped cloning a full machine snapshot into IndexedDB every two seconds.',
      'HARD RESET clears the local cache and BATVAULT files, then boots a fresh machine.',
      'WAYNE Editor loads NOTE when that file exists. Settings arrows select a row, and Enter changes that row.',
      'If the shared worker is gone, a later page reboots from the saved disk when the last session was left on. It does not restore a frozen CPU snapshot.'
    ]
  },
  {
    version: '1.6.1',
    date: '19 Dec 2026',
    title: 'Calculator, mouse, and clock repairs',
    request: 'UI doesnt work quite right. A bit glitchy and wrong results. Nothing displayed on calculator. "Clock" in bottom right corner goes very fast. Possible to have real time since power on?',
    changes: [
      'Calculator keys are labelled, and calculator results appear in the window.',
      'Multiply and divide no longer overflow milles arithmetic.',
      'A held mouse button no longer fires a second click.',
      'The taskbar clock shows real time since POWER ON.'
    ]
  },
  {
    version: '1.6.0',
    date: '19 Dec 2026',
    title: 'GOTHAM OS desktop overhaul',
    request: 'GOTHAM OS — COMPLETE DESKTOP AND USER EXPERIENCE OVERHAUL',
    changes: [
      'Turned GOTHAM OS into a usable 320×200 Wayne desktop with labelled icons, windows, START, and working applications.',
      'BATVAULT files persist across reboot. Settings save in GOTHAM.CFG.',
      'Repaired lowercase Help opening, and reserved every sector of a multi-sector BATVAULT file so KERNEL rewrites cannot overwrite documents.'
    ]
  },
  {
    version: '1.5.0',
    date: '19 Dec 2026',
    title: 'Component visuals and proof',
    request: 'Please create visuals for all components, similar to the original CPU design we made. Visuals must match actual component 1:1.',
    changes: [
      'Every installed component now has a die-style drawing of its real internals.',
      'The drawings read live machine state: WAYNE-32 registers, BAT-VISION commands, RAM bytes, BATVAULT entries, and the presented framebuffer.',
      'Added a written proof that the monitor picture comes from the virtual components.'
    ]
  },
  {
    version: '1.4.1',
    date: '19 Dec 2026',
    title: 'Shutdown control',
    request: 'Add a shutdown button to the computer also.',
    changes: [
      'BATBOARD, BATMONITOR, GOTHAM OS, BATDEBUG, WAYNE LABS, and the performance dashboard gained a SHUTDOWN button.',
      'SHUTDOWN powers the machine off and keeps BATVAULT files.'
    ]
  },
  {
    version: '1.4.0',
    date: '19 Dec 2026',
    title: 'Visible desktop and site version',
    request: 'BATCOMPUTER — DESKTOP DISPLAY FAILURE. also add version numbers on the webpage so i can track the most recent version',
    changes: [
      'The desktop had booted, but TEXT commands drew black glyphs on a dark background, so the monitor looked almost blank.',
      'The kernel now draws wallpaper, labelled icons, windows, START, a taskbar, and a pointer through BAT-VISION.',
      'The site began showing a version number. v1.4.0 was the first numbered release.'
    ]
  },
  {
    version: '1.3.0',
    date: '19 Dec 2026',
    title: 'Guide, review, and component drawings',
    request: 'please do a complete review of all fucntions. Create a simple guide for using this machine. Try out all OS features. I can not find the visuals for each component. Make it if you havent',
    changes: [
      'Reviewed the installed OS and laboratory functions.',
      'Published the user guide and made component drawings reachable from BATBOARD.',
      'This work landed before the public version badge existed, so it is numbered here after the fact.'
    ]
  },
  {
    version: '1.2.0',
    date: '19 Dec 2026',
    title: 'Shared machine, OS services, and live laboratories',
    request: 'FUNCTIONAL COMPLETION & VISUAL HARDWARE EXPANSION, plus keep BATCOMPUTER on across windows/popups. nothing shows on the monitor when started',
    changes: [
      'One SharedWorker keeps the same machine on while other BATCOMPUTER pages are open.',
      'GOTHAM gained shell commands, BATVAULT files, calculator, file manager, editor, and guest RUN.',
      'Laboratories inspect the live machine. A blank monitor after POWER ON was repaired so the framebuffer reached the canvas.'
    ]
  },
  {
    version: '1.1.0',
    date: '19 Dec 2026',
    title: 'Performance, architecture drawing, and manuals',
    request: 'PERFORMANCE ARCHITECTURE UPGRADE. Is there a full architecture drawing of all components, and full documentation of the OS and the programming language? Create all of these.',
    changes: [
      'The simulation stayed in a worker so the page could remain responsive.',
      'Published the full architecture drawing, the GOTHAM OS manual, and the BATScript manual.'
    ]
  },
  {
    version: '1.0.0',
    date: '19 Dec 2026',
    title: 'Bootable WAYNE-32 machine',
    request: 'PROJECT BATCOMPUTER. Start only M0 and M1. Then: ok just finish all phases and push to github when done',
    changes: [
      'Moved the CPU museum to /projects/batcomputer/cpu/ and kept the old museum routes as redirects.',
      'Installed WAYNE-32, BATBOARD, RAM, ROM, BATVAULT, BAT-VISION, and the other virtual components.',
      'POWER ON runs WAYNE BIOS, the bootloader, and the GOTHAM kernel, then presents the framebuffer.'
    ]
  },
  {
    version: '0.1.0',
    date: '19 Dec 2026',
    title: 'CPU museum',
    request: 'THE CPU PROJECT — MASTER EXPANSION PLAN',
    changes: [
      'The earlier CPU museum became the teaching exhibit that BATCOMPUTER later preserved.',
      'That museum is separate from the running WAYNE-32 processor.'
    ]
  }
];
