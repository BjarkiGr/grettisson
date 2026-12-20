# How to use BATCOMPUTER

This is the short guide. The same page is published at `/projects/batcomputer/guide/`.

## Start

1. Open `/projects/batcomputer/`.
2. Press **POWER ON BATCOMPUTER**.
3. Wait for the GOTHAM desktop: wallpaper, labelled icons, taskbar, clock, and the amber START control.
4. Click the monitor so it can receive keys. A amber outline means the monitor has focus.
5. Press **SHUTDOWN** when you want the machine off. BATVAULT files stay on disk.
6. Press **HARD RESET** if the machine freezes or you want a factory start. That clears the local cache and BATVAULT files, then boots a fresh machine.

The machine stays on while you open other BATCOMPUTER pages. SHUTDOWN on BATBOARD or BATMONITOR powers it off. HARD RESET is on the same pages.

## Desktop

Click an icon, or press START.

| Icon | Application |
| --- | --- |
| TERM | Terminal |
| CALC | Calculator |
| FILE | BATVAULT Explorer |
| EDIT | WAYNE Editor |
| PROC | Process Manager |
| MON | System Monitor |
| HARD | Hardware Explorer |
| LABS | WAYNE LABS |
| SET | Settings |
| HELP | Help |

Window controls: drag the title bar to move, `-` minimises, `+` maximises, `X` closes. Taskbar buttons restore open apps. Right-click the desktop for a short menu.

Calculator keys are labelled. Click them or type an expression. The taskbar clock is real time since POWER ON.

Shortcuts: Alt+Tab switches windows, Alt+F4 closes the focused window, Ctrl+Esc or the Windows key opens START, Escape closes menus.

## Terminal

`HELP`, `INFO`, `VERSION`, `LS`, `PWD`, `CD`, `CAT`, `MKDIR`, `WRITE`, `DELETE`, `RENAME`, `COPY`, `MOVE`, `TOUCH`, `RUN`, `CLEAR`, `PS`, `KILL`, `MEM`, `CPU`, `DISK`, `GPU`, `REBOOT`, `SHUTDOWN`.

The site version history is at `/projects/batcomputer/history/`. Click the version badge on any BATCOMPUTER page to open it.

Quoted strings are supported, for example `WRITE NOTE "HELLO DISK"`.

## Files, editor, and programs

File Manager lists the current BATVAULT directory. Enter opens a file. `N` creates a folder. `D` creates a text document. Delete removes the selected entry. F1 or Ctrl+H opens context help.

WAYNE Editor opens `NOTE` when that file exists. It saves with Ctrl+S, then Y. Files stay on BATVAULT after shutdown.

Settings: arrow keys select a row, Enter changes that row, S saves `GOTHAM.CFG`.

WAYNE LABS uses the same BATScript compiler as the studio page. `C` compiles, `R` runs, `S` saves `PROGRAM.BAT`.

## Component drawings

Open `/projects/batcomputer/components/` for every component visual. Hardware Explorer inside GOTHAM OS reads the same live machine state. Enter on a selected part opens that laboratory.

The CPU museum is a separate exhibit. The running processor is WAYNE-32.
