# BATScript

BATScript is the guest programming language of BATCOMPUTER. The compiler emits WAYNE-32 assembly and machine code. The program never runs as JavaScript. GOTHAM OS loads the image at `0x00040000` and the CPU executes it in user mode.

The same manual is published at `/projects/batcomputer/language/`.

## Program shape

Statements are separated by newlines. Spaces and tabs are ignored. `#` starts a comment to the end of the line. Names begin with a letter or underscore.

Keywords: `let`, `if`, `else`, `end`, `while`, `fn`, `return`, `print`, `input`, `true`, `false`.

## Values

| Kind | Written as | Runtime form |
| --- | --- | --- |
| Integer | `0`, `42` | 32-bit word. Decimal digits only. |
| Boolean | `true`, `false` | `true` is 1. `false` is 0. |
| String | `"HELLO"` | NUL-terminated bytes. A string value is the address of those bytes. Quotes inside a string are stripped when assembly is emitted. |

There are no arrays, objects, or floating-point numbers.

## Statements

```
let n = 0
n = n + 1

if n == 0
  print "zero"
else
  print n
end

while n < 3
  print n
  n = n + 1
end

print "HELLO FROM BATSCRIPT"
clear_screen
draw_rect 40 40 80 40
draw_pixel(20, 20)
```

`if` and `while` bodies end with `end`. The `else` branch is optional. A call may use parentheses and commas, or a bare name followed by arguments on the same line. Using an unknown name is a compile error.

## Operators

Highest precedence first: unary `-`; then `*`, `/`, `%`; then `+`, `-`; then `==`, `!=`, `<`, `>`, `<=`, `>=`. Parentheses group expressions. Comparisons yield 1 or 0. Division and remainder use WAYNE-32 `DIV` and `MOD`.

## Functions

```
fn add(a, b)
  return add_a + add_b
end
print add(6, 7)
```

Functions are collected before the main body runs. Each argument is stored in a slot named `function_parameter`, such as `add_a`. The body may use either the bare parameter name `a` or the slot name `add_a`. The return value comes back in `r0`. A missing return expression yields 0.

## Builtins

| Name | Arguments | Effect |
| --- | --- | --- |
| `print` | one value | Syscall 1 WRITE. Numbers are converted to decimal text. |
| `input` | none | Syscall 10 KEY. |
| `read_key` | none | Same as `input`. |
| `clear_screen` | none | Syscall 9 CLEAR with colour `#16181C`, then PRESENT. |
| `draw_pixel` | x, y | Syscall 9 PIXEL in `#FFB020`. |
| `draw_line` | x0, y0, x1, y1 | Syscall 9 LINE in `#FFB020`. |
| `draw_rect` | x, y, w, h | Syscall 9 FILLED_RECT in `#FFB020`. |
| `play_tone` | frequency | Syscall 12 AUDIO. Default frequency 440. |
| `sleep` | none | Reads the timer, then waits until the tick count changes. |

Graphics builtins do not take a colour. Guest code cannot poke GPU registers directly.

## Compilation and execution

1. The compiler tokenises and parses the source. Errors report `line:column`.
2. It emits WAYNE-32 assembly.
3. The assembler produces bytes with origin `0x00040000`.
4. Variables occupy 4-byte slots starting at `0x00048000`.
5. The host writes the image into RAM and sets the spawn mailbox. The kernel launches user mode at `0x00040000`.
6. The program ends with syscall 0 EXIT and GOTHAM OS returns to the desktop loop.
