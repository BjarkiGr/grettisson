import { add, binaryValue, splitWork } from "./factory.js";

const STORE = "inside-computer-progress";
const TOUR = [
  ["1", "What is a computer?"],
  ["2", "Meet the CPU"],
  ["3", "The apple calculation"],
  ["4", "Zeros and ones"],
  ["5", "Memory shelves"],
  ["6", "The factory bell"],
  ["7", "One worker or sixteen?"],
];
const GAMES = [
  ["A", "Build a number"],
  ["B", "Feed the CPU"],
  ["C", "Sort the instructions"],
  ["D", "Memory master"],
  ["E", "Build a program"],
  ["F", "Factory challenge"],
];

const STEPS = [
  {
    id: "fetch",
    title: "Step 1 — Fetch",
      card: "ADD the two numbers.",
    chip: "The CPU first gets the instruction it needs to follow.",
    detail: "Fetch means the CPU reads the next instruction from memory, using the program counter as a bookmark.",
  },
  {
    id: "decode",
    title: "Step 2 — Decode",
    card: "Ah! We need to add two numbers.",
    chip: "The control unit figures out what the instruction means.",
    detail: "Decode turns the instruction card into control signals. Those signals tell the registers, ALU, and memory what to do.",
  },
  {
    id: "load",
    title: "Step 3 — Load",
    card: "The numbers go into little bowls.",
    chip: "The CPU puts the numbers it needs into small temporary storage spaces called registers.",
    detail: "Registers are the fastest storage inside the CPU. They hold the values an instruction is about to use.",
  },
  {
    id: "execute",
    title: "Step 4 — Execute",
    card: "The counting station adds them.",
    chip: "The ALU is the part of the CPU that does calculations.",
    detail: "ALU means Arithmetic Logic Unit. It can add, subtract, and compare. Here it adds the two register values.",
  },
  {
    id: "store",
    title: "Step 5 — Store",
    card: "The answer is kept for later.",
    chip: "The computer keeps the answer so it can use it again.",
    detail: "The result can stay in a register or be written back to RAM, the short-term working memory.",
  },
  {
    id: "output",
    title: "Step 6 — Output",
    card: "The finished order leaves the factory.",
    chip: "The finished apples leave the factory.",
    detail: "Output is the answer leaving the computer: a screen, a speaker, or another device.",
  },
];

const state = {
  hash: location.hash || "#home",
  progress: loadProgress(),
  order: 5,
  part: null,
  a: 5,
  b: 3,
  calcStep: -1,
  calcTimer: 0,
  bits: [0, 0, 0, 0, 0, 0, 0, 0],
  binaryWon: false,
  memory: Array(8).fill(null),
  memoryAsk: 4,
  memoryFound: false,
  memGame: null,
  bellStep: 0,
  clockHz: 1,
  clockRun: false,
  clockTimer: 0,
  cores: 1,
  coreRun: null,
  gameBits: [0, 0, 0, 0, 0, 0, 0, 0],
  gameTarget: 42,
  feed: { left: null, right: null, bowl: [null, null], started: false },
  sortPicked: [],
  sortFeedback: "",
  memPlay: null,
  program: [],
  programRun: "",
  challengeWorkers: 4,
  challenge: null,
  more: false,
};

function loadProgress() {
  try {
    return JSON.parse(localStorage.getItem(STORE) || "{}") || {};
  } catch {
    return {};
  }
}

function saveProgress() {
  localStorage.setItem(STORE, JSON.stringify(state.progress));
}

function mark(id) {
  if (state.progress[id]) return;
  state.progress[id] = true;
  saveProgress();
}

function doneCount() {
  return [...TOUR.map((t) => "tour-" + t[0]), ...GAMES.map((g) => "game-" + g[0])].filter((id) => state.progress[id]).length;
}

function chipSvg() {
  return `<svg viewBox="0 0 92 92" width="92" height="92" aria-hidden="true">
    <circle cx="46" cy="52" r="30" fill="#e23d3d" stroke="#3b2a22" stroke-width="4"/>
    <path d="M46 24c8-16 24-14 26-4-12 2-18 8-22 14" fill="#3f9d4a" stroke="#3b2a22" stroke-width="3"/>
    <circle cx="36" cy="50" r="5" fill="#fff"/>
    <circle cx="56" cy="50" r="5" fill="#fff"/>
    <circle cx="37" cy="51" r="2.5" fill="#3b2a22"/>
    <circle cx="57" cy="51" r="2.5" fill="#3b2a22"/>
    <path d="M36 64c6 6 14 6 20 0" fill="none" stroke="#3b2a22" stroke-width="3" stroke-linecap="round"/>
    <rect x="28" y="72" width="10" height="8" rx="2" fill="#4aa3e0" stroke="#3b2a22" stroke-width="2"/>
    <rect x="54" y="72" width="10" height="8" rx="2" fill="#4aa3e0" stroke="#3b2a22" stroke-width="2"/>
  </svg>`;
}

function say(text) {
  return `<div class="chip-say">${chipSvg()}<div class="bubble">${text}</div></div>`;
}

function more(detail) {
  return `<div class="more"><button type="button" class="alt" data-more>More details</button>${state.more ? `<p>${detail}</p>` : ""}</div>`;
}

function apple(x, y, r = 14) {
  return `<g transform="translate(${x} ${y})"><circle r="${r}" fill="#e23d3d" stroke="#3b2a22" stroke-width="3"/><path d="M0 ${-r + 2}c4-8 10-8 12-3" fill="none" stroke="#3f9d4a" stroke-width="3" stroke-linecap="round"/></g>`;
}

function factoryScene() {
  return `<svg class="factory" viewBox="0 0 900 460" role="img" aria-label="Interactive apple factory">
    <rect x="0" y="270" width="900" height="190" fill="#b7e39a"/>
    <rect x="0" y="0" width="900" height="270" fill="#bfe6ff"/>
    <circle cx="790" cy="62" r="34" fill="#f2c14e" stroke="#3b2a22" stroke-width="4"/>
    <ellipse cx="120" cy="78" rx="46" ry="22" fill="#fff" opacity="0.9"/>
    <ellipse cx="160" cy="70" rx="34" ry="18" fill="#fff" opacity="0.9"/>
    <g data-go="#tour/1" style="cursor:pointer">
      <rect x="28" y="168" width="200" height="200" rx="20" fill="#fff4d6" stroke="#3b2a22" stroke-width="5"/>
      <polygon points="28,168 128,96 228,168" fill="#e23d3d" stroke="#3b2a22" stroke-width="5"/>
      <rect x="86" y="230" width="84" height="138" rx="10" fill="#c9843a" stroke="#3b2a22" stroke-width="4"/>
      <circle cx="154" cy="300" r="6" fill="#f2c14e" stroke="#3b2a22" stroke-width="2"/>
      <text x="128" y="214" text-anchor="middle" font-size="20" font-weight="800">Enter</text>
    </g>
    <g data-go="#tour/2" style="cursor:pointer">
      <rect x="250" y="128" width="200" height="150" rx="18" fill="#ffe08a" stroke="#3b2a22" stroke-width="5"/>
      <text x="350" y="162" text-anchor="middle" font-size="18" font-weight="800">CPU manager</text>
      <circle cx="322" cy="214" r="18" fill="#f6d7b0" stroke="#3b2a22" stroke-width="3"/>
      <circle cx="316" cy="212" r="2.5" fill="#3b2a22"/>
      <circle cx="328" cy="212" r="2.5" fill="#3b2a22"/>
      <rect x="306" y="232" width="32" height="24" rx="8" fill="#4aa3e0" stroke="#3b2a22" stroke-width="3"/>
      <text x="400" y="214" text-anchor="middle" font-size="14" font-weight="800">bowls</text>
      <ellipse cx="392" cy="248" rx="16" ry="10" fill="#fff" stroke="#3b2a22" stroke-width="3"/>
      <ellipse cx="424" cy="248" rx="16" ry="10" fill="#fff" stroke="#3b2a22" stroke-width="3"/>
    </g>
    <g data-go="#tour/3" style="cursor:pointer">
      <rect x="470" y="188" width="170" height="100" rx="16" fill="#fff" stroke="#3b2a22" stroke-width="5"/>
      <text x="555" y="222" text-anchor="middle" font-size="18" font-weight="800">ALU count</text>
      <text x="555" y="258" text-anchor="middle" font-size="22" font-weight="800">5 + 3</text>
    </g>
    <g data-go="#tour/5" style="cursor:pointer">
      <rect x="668" y="132" width="204" height="176" rx="16" fill="#f7c98a" stroke="#3b2a22" stroke-width="5"/>
      <text x="770" y="164" text-anchor="middle" font-size="18" font-weight="800">RAM shelves</text>
      <rect x="688" y="180" width="48" height="40" rx="6" fill="#fff" stroke="#3b2a22" stroke-width="3"/>
      <rect x="746" y="180" width="48" height="40" rx="6" fill="#fff" stroke="#3b2a22" stroke-width="3"/>
      <rect x="804" y="180" width="48" height="40" rx="6" fill="#fff" stroke="#3b2a22" stroke-width="3"/>
      <rect x="688" y="232" width="48" height="40" rx="6" fill="#fff" stroke="#3b2a22" stroke-width="3"/>
      <rect x="746" y="232" width="48" height="40" rx="6" fill="#fff" stroke="#3b2a22" stroke-width="3"/>
      <rect x="804" y="232" width="48" height="40" rx="6" fill="#fff" stroke="#3b2a22" stroke-width="3"/>
      <text x="712" y="206" text-anchor="middle" font-size="14" font-weight="800">04</text>
    </g>
    <g data-go="#tour/6" style="cursor:pointer">
      <circle cx="620" cy="118" r="28" fill="#f2c14e" stroke="#3b2a22" stroke-width="4"/>
      <rect x="614" y="84" width="12" height="16" rx="3" fill="#c9843a" stroke="#3b2a22" stroke-width="3"/>
      <text x="620" y="124" text-anchor="middle" font-size="12" font-weight="800">Bell</text>
    </g>
    <rect x="230" y="318" width="620" height="34" rx="10" fill="#8d6a45" stroke="#3b2a22" stroke-width="4"/>
    <g class="belt">
      ${apple(280, 308, 16)}
      ${apple(370, 308, 16)}
      ${apple(460, 308, 16)}
      ${apple(550, 308, 16)}
    </g>
    <g transform="translate(168 292) scale(0.62)">${chipSvg()}</g>
    <text x="250" y="430" font-size="16" font-weight="800">Conveyor belts carry the apples, like buses carry data.</text>
  </svg>`;
}

function progressBar() {
  const total = TOUR.length + GAMES.length;
  const done = doneCount();
  return `<div class="card"><p>Activities completed: ${done} of ${total}</p><div class="progress" aria-hidden="true"><span style="width:${(done / total) * 100}%"></span></div></div>`;
}

function switches(bits, attr) {
  return `<div class="switches">${bits
    .map(
      (bit, i) =>
        `<button type="button" class="switch ${bit ? "on" : ""}" ${attr}="${i}" aria-pressed="${bit ? "true" : "false"}">${bit ? "1<br>ON" : "0<br>OFF"}<br>${2 ** (7 - i)}</button>`,
    )
    .join("")}</div>`;
}

function home() {
  return `<section class="hero">
    <h1>INSIDE THE COMPUTER</h1>
    <p>Let's discover what happens inside a computer!</p>
    ${factoryScene()}
    ${say("Hi! I'm CHIP. Did you know that inside your computer, billions of tiny operations happen every second? Let's explore how it works!")}
    <div class="row">
      <a class="big" href="#tour">Guided Tour</a>
      <a class="big" href="#play" style="background:#4aa3e0;border-color:#2d6f9c;color:white;text-decoration:none">Playground</a>
    </div>
    <p>Tap a part of the factory to visit it. The manager is the CPU. The counting station is the ALU. The shelves are RAM.</p>
    <div class="explore">
      <a href="#tour/1">Orders</a>
      <a href="#tour/2">CPU manager</a>
      <a href="#tour/3">Counting station</a>
      <a href="#tour/5">RAM shelves</a>
      <a href="#tour/6">Factory bell</a>
    </div>
  </section>
  ${progressBar()}`;
}

function tourHome() {
  return `<section class="hero"><h1>Guided Tour</h1>
    ${say("We will walk through the factory one room at a time.")}
    <div class="cards">${TOUR.map(([id, title]) => `<a class="big" href="#tour/${id}" style="text-decoration:none">${state.progress["tour-" + id] ? "✓ " : ""}${id}. ${title}</a>`).join("")}</div>
  </section>`;
}

function chapter1() {
  const apples = "🍎".repeat(state.order);
  return `<section class="hero"><h1>What is a computer?</h1>
    ${say("A computer takes information, works with it and gives you an answer. It does exactly what its instructions tell it to do.")}
    <p>A computer receives information, follows instructions, processes the information, and produces an answer.</p>
    <div class="card">
      <p>A customer orders red apples.</p>
      <label>How many? <input id="order" type="number" min="1" max="9" value="${state.order}"></label>
      <button type="button" data-order>Send the order</button>
      <p class="apples" aria-label="${state.order} apples">${apples}</p>
      <p>The factory received the order ${state.order}. The finished order is ${state.order} red apples.</p>
    </div>
    <p>Computers can work with numbers, pictures, sound, and words. Each kind of information is stored and processed inside the machine.</p>
    ${more("Input is information coming in. Processing follows a program. Output is the answer going out. The same computer can handle pictures and sound because those can be represented as numbers.")}
    <p><a href="#tour/2">Next: Meet the CPU</a></p>
  </section>`;
}

function chapter2() {
  const parts = {
    control: ["Control Unit", "A worker reads the instruction cards and directs the factory.", "The control unit reads each instruction and tells the other parts what to do."],
    alu: ["ALU — Arithmetic Logic Unit", "The counting station adds, subtracts, and compares numbers.", "The ALU performs arithmetic and comparisons. It does not decide the program. It calculates when the control unit asks."],
    registers: ["Registers", "These little bowls are called registers. They help the CPU hold numbers while it is working.", "Registers are tiny, very fast storage cells inside the CPU. A program keeps useful values there for a short time."],
  };
  const chosen = state.part && parts[state.part];
  return `<section class="hero"><h1>Meet the CPU</h1>
    ${say("The CPU is the Central Processing Unit. It's the part of a computer that carries out instructions and controls many of its operations.")}
    <p>In our factory, the CPU is the manager. Tap a part to see what it does.</p>
    <div class="row">
      <button type="button" data-part="control">Control Unit</button>
      <button type="button" class="alt" data-part="alu">ALU counting station</button>
      <button type="button" class="warm" data-part="registers">Register bowls</button>
    </div>
    ${
      chosen
        ? `<div class="card"><h2>${chosen[0]}</h2><p>${chosen[1]}</p><div class="apples">${state.part === "alu" ? "5 + 3 = 8" : state.part === "registers" ? "🥣 5   🥣 3" : "📋 Fetch → Decode"}</div>${more(chosen[2])}</div>`
        : ""
    }
    <p><a href="#tour/3">Next: The apple calculation</a></p>
  </section>`;
}

function calcView() {
  const sum = add(state.a, state.b);
  const step = state.calcStep >= 0 ? STEPS[state.calcStep] : null;
  const card = step
    ? step.id === "fetch"
      ? `ADD ${state.a} AND ${state.b}.`
      : step.card
    : "Press Start to follow the apples.";
  const bowls =
    state.calcStep >= 2
      ? `<p>Register bowls: 🥣 ${state.a} and 🥣 ${state.b}${state.calcStep >= 4 ? ` · answer bowl ${sum}` : ""}</p>`
      : `<p>Baskets: A has ${state.a} apples. B has ${state.b} apples.</p>`;
  const math = state.calcStep >= 3 ? `<p class="apples">${state.a} + ${state.b} = ${sum}</p>` : "";
  const out = state.calcStep >= 5 ? `<p class="apples">${"🍎".repeat(Math.min(sum, 16))}</p>${say(`Great job! We made ${sum} apples!`)}` : "";
  const stageArt = `<svg class="factory" viewBox="0 0 640 160" aria-hidden="true">
    <rect width="640" height="160" fill="#fff6e8"/>
    <text x="70" y="28" text-anchor="middle" font-weight="800">Basket A</text>
    <text x="190" y="28" text-anchor="middle" font-weight="800">Basket B</text>
    ${Array.from({ length: state.a }, (_, i) => apple(40 + (i % 5) * 16, 58 + Math.floor(i / 5) * 18, 8)).join("")}
    ${Array.from({ length: state.b }, (_, i) => apple(160 + (i % 5) * 16, 58 + Math.floor(i / 5) * 18, 8)).join("")}
    <rect x="280" y="36" width="70" height="54" rx="12" fill="${state.calcStep >= 2 ? "#ffe08a" : "#fff"}" stroke="#3b2a22" stroke-width="3"/>
    <text x="315" y="68" text-anchor="middle" font-weight="800">${state.calcStep >= 2 ? state.a : "?"}</text>
    <rect x="370" y="36" width="70" height="54" rx="12" fill="${state.calcStep >= 2 ? "#ffe08a" : "#fff"}" stroke="#3b2a22" stroke-width="3"/>
    <text x="405" y="68" text-anchor="middle" font-weight="800">${state.calcStep >= 2 ? state.b : "?"}</text>
    <text x="360" y="118" text-anchor="middle" font-size="13" font-weight="800">registers</text>
    <rect x="470" y="30" width="140" height="80" rx="14" fill="${state.calcStep >= 3 ? "#d9f2ff" : "#fff"}" stroke="#3b2a22" stroke-width="3"/>
    <text x="540" y="76" text-anchor="middle" font-weight="800">${state.calcStep >= 3 ? `${state.a} + ${state.b} = ${sum}` : "ALU"}</text>
  </svg>`;
  return `<section class="hero"><h1>The apple calculation</h1>
    ${say(`We have ${state.a} apples. Our friend gives us ${state.b} more. How many apples do we have?`)}
    <div class="row">
      <label>Basket A <input id="num-a" type="number" min="0" max="9" value="${state.a}"></label>
      <label>Basket B <input id="num-b" type="number" min="0" max="9" value="${state.b}"></label>
      <button type="button" data-calc="start">Start</button>
      <button type="button" class="alt" data-calc="step">Next step</button>
      <button type="button" class="warm" data-calc="replay">Replay</button>
    </div>
    <div class="card">
      <h2>${step ? step.title : "Ready"}</h2>
      <p>${card}</p>
      ${stageArt}
      ${step ? say(step.chip) : ""}
      ${bowls}${math}${out}
      ${step ? more(step.detail) : ""}
    </div>
    <p><a href="#tour/4">Next: Zeros and ones</a></p>
  </section>`;
}

function chapter4() {
  const value = binaryValue(state.bits);
  if (value === 10) {
    state.binaryWon = true;
    mark("tour-4");
  }
  return `<section class="hero"><h1>Zeros and ones</h1>
    ${say("A computer represents information using two states: 0 means OFF and 1 means ON.")}
    <p>These eight switches work together. Each place is worth twice as much as the place on its right.</p>
    ${switches(state.bits, "data-bit")}
    <p>Binary: <b>${state.bits.join("")}</b> &nbsp; Decimal number: <b>${value}</b></p>
    <p>Example: 00000101 = 5. Another: 00001000 = 8.</p>
    <p>Can you make the number 10?</p>
    ${state.binaryWon ? `<p class="feedback">That's right! 00001010 is 10. You switched the lights to make a number.</p>` : value === 0 ? `<p>Turn the switches on and off. Watch the number change.</p>` : `<p>Nice try! You made ${value}. Look at the place values under each switch.</p>`}
    <p>These switches are a simple way to imagine computer information. Real computer hardware uses electrical signals and physical circuits.</p>
    ${more("Eight bits make one byte. With 8 bits a computer can represent 256 different patterns, from 0 to 255.")}
    <p><a href="#tour/5">Next: Memory shelves</a></p>
  </section>`;
}

function chapter5() {
  const shelves = state.memory
    .map((value, i) => `<button type="button" class="shelf ${i === state.memoryAsk ? "hot" : ""}" data-shelf="${i}">Box ${String(i).padStart(2, "0")}<br>${value == null ? "empty" : value}</button>`)
    .join("");
  return `<section class="hero"><h1>Memory: the big storage shelves</h1>
    ${say("RAM is a computer's short-term working memory. It holds information and instructions that the computer is currently using.")}
    <p>Each box is a memory location. Tap a box, then put a number in it.</p>
    <div class="row"><label>Number <input id="mem-val" type="number" min="0" max="99" value="7"></label></div>
    <div class="shelves">${shelves}</div>
    <button type="button" data-find>Find box ${String(state.memoryAsk).padStart(2, "0")}</button>
    ${state.memoryFound ? `<p>${say(`CHIP needs to find the number stored in box ${String(state.memoryAsk).padStart(2, "0")}.`)} Box ${String(state.memoryAsk).padStart(2, "0")} holds ${state.memory[state.memoryAsk] == null ? "nothing yet. Put a number there first." : state.memory[state.memoryAsk] + "."}</p>` : `<p>CHIP needs to find the number stored in box ${String(state.memoryAsk).padStart(2, "0")}.</p>`}
    <div class="card">
      <h2>Memory challenge</h2>
      <button type="button" class="alt" data-mem-start>Show three numbers</button>
      <div id="mem-play">${memoryChallenge()}</div>
    </div>
    ${more("RAM is random-access memory. The CPU can read or write any address quickly. RAM usually forgets its contents when the power goes off.")}
    <p><a href="#tour/6">Next: The factory bell</a></p>
  </section>`;
}

function memoryChallenge() {
  const game = state.memGame;
  if (!game) return "<p>CHIP will hide three numbers. Then you find the right box.</p>";
  if (game.phase === "show") return `<p>${game.items.map((item) => `Box ${String(item.box).padStart(2, "0")} has ${item.value}`).join(". ")}.</p><button type="button" data-mem-hide>Hide the shelves</button>`;
  if (game.phase === "ask") {
    return `<p>Which number was in box ${String(game.ask.box).padStart(2, "0")}?</p>
      <div class="row">${game.items.map((item) => `<button type="button" data-mem-answer="${item.value}">${item.value}</button>`).join("")}</div>
      ${game.feedback ? `<p class="feedback">${game.feedback}</p>` : ""}`;
  }
  return "";
}

function chapter6() {
  const names = ["Fetch", "Decode", "Load", "Execute", "Store", "Output"];
  return `<section class="hero"><h1>The computer clock</h1>
    ${say("Each time the factory bell rings, the factory can move to its next step.")}
    <button type="button" class="warm" data-bell style="font-size:28px">Ring the bell</button>
    <p>Current step: <b>${names[state.bellStep % names.length]}</b></p>
    <div class="apples">${state.bellStep % 2 ? "🍎 🍎 🍎 →" : "→ 🍎 🍎 🍎"}</div>
    <label>Clock speed <input id="hz" type="range" min="1" max="4" value="${state.clockHz}"></label>
    <button type="button" class="alt" data-clock>${state.clockRun ? "Stop the clock" : "Start the clock"}</button>
    <p>The clock helps synchronise the computer's work. Faster clock speeds can allow more cycles in a given amount of time, although there is more to computer performance than clock speed alone.</p>
    ${more("A clock cycle is one tick. Some instructions take several cycles. Cache, memory speed, and how many cores are busy also affect how fast a program feels.")}
    <p><a href="#tour/7">Next: One worker or sixteen?</a></p>
  </section>`;
}

function chapter7() {
  const parts = splitWork(100, state.cores);
  const run = state.coreRun;
  return `<section class="hero"><h1>One worker or sixteen?</h1>
    ${say("Some computers have multiple CPU cores. Each core can work on its own tasks, allowing the computer to do more things at once.")}
    <p>Sort 100 apples. Choose how many workers help.</p>
    <div class="row">
      ${[1, 4, 16].map((n) => `<button type="button" data-cores="${n}">${n} worker${n === 1 ? "" : "s"}</button>`).join("")}
      <button type="button" class="alt" data-core-run>Start sorting</button>
    </div>
    <p>Workers: ${state.cores}. Apples for each: ${parts.join(", ")}.</p>
    <p>100 does not divide evenly by every worker count. Some workers may get one extra apple.</p>
    <div>${parts.map((count, i) => `<span class="worker">Worker ${i + 1}: ${run ? Math.min(count, run.done[i] || 0) : 0}/${count}</span>`).join("")}</div>
    <p>Total remaining: ${run ? run.left : 100}. ${run && run.left === 0 ? "The order is finished." : ""}</p>
    <p>Not every job can be divided equally. If one worker must wait for another, extra workers do not make that part faster.</p>
    ${more("A CPU core can run its own instruction stream. Programs must be written so the work can be split. Shared steps can limit the speed-up.")}
    <p><a href="#play">Try the Playground</a></p>
  </section>`;
}

function playHome() {
  return `<section class="hero"><h1>Playground</h1>
    ${say("Pick a game. You can try as many times as you like.")}
    <div class="cards">${GAMES.map(([id, title]) => `<a class="big" href="#play/${id}" style="text-decoration:none">${state.progress["game-" + id] ? "✓ " : ""}Game ${id}: ${title}</a>`).join("")}</div>
  </section>`;
}

function gameA() {
  const value = binaryValue(state.gameBits);
  return `<section class="hero"><h1>Build a number</h1>
    ${say(`Can you make ${state.gameTarget}?`)}
    ${switches(state.gameBits, "data-game-bit")}
    <p>You made <b>${value}</b>. Binary ${state.gameBits.join("")}.</p>
    <button type="button" data-check-a>Check</button>
    <p class="feedback" id="game-a-msg">${state.gameAmsg || ""}</p>
    <p><a href="#play">Back to games</a></p>
  </section>`;
}

function gameB() {
  const ready = state.feed.bowl[0] != null && state.feed.bowl[1] != null;
  const sum = ready ? add(state.feed.bowl[0], state.feed.bowl[1]) : null;
  return `<section class="hero"><h1>Feed the CPU</h1>
    ${say("Put 5 in the first bowl and 3 in the second bowl. Then press Start.")}
    <div class="row">
      <button type="button" data-feed="5">Take 5</button>
      <button type="button" data-feed="3">Take 3</button>
      <button type="button" data-feed="8">Take 8</button>
      <button type="button" class="alt" data-bowl="0">Put in bowl 1</button>
      <button type="button" class="alt" data-bowl="1">Put in bowl 2</button>
      <button type="button" class="warm" data-feed-start ${ready ? "" : "disabled"}>Start</button>
    </div>
    <p>Holding: ${state.feed.held ?? "nothing"}. Bowl 1: ${state.feed.bowl[0] ?? "empty"}. Bowl 2: ${state.feed.bowl[1] ?? "empty"}.</p>
    ${state.feed.started && ready ? `<p class="apples">${state.feed.bowl[0]} + ${state.feed.bowl[1]} = ${sum}</p><p class="feedback">${state.feed.bowl[0] === 5 && state.feed.bowl[1] === 3 ? "That's right! You just made the computer add two numbers." : "Nice try! Let's look at the numbers again. The bowls should hold 5 and 3."}</p>` : ""}
    <p><a href="#play">Back to games</a></p>
  </section>`;
}

function gameC() {
  return `<section class="hero"><h1>Sort the instructions</h1>
    ${say("Arrange the cards: Fetch, then Decode, then Execute, then Store.")}
    <div class="cards">${["Store", "Fetch", "Execute", "Decode"].map((name) => `<button type="button" data-sort="${name}" class="${state.sortPicked.includes(name) ? "picked" : ""}">${name}</button>`).join("")}</div>
    <p>Your order: ${state.sortPicked.join(" → ") || "tap the cards in order"}</p>
    <button type="button" data-sort-reset>Start over</button>
    <p class="feedback">${state.sortFeedback}</p>
    <p><a href="#play">Back to games</a></p>
  </section>`;
}

function gameD() {
  const game = state.memPlay;
  let body = `<button type="button" data-d-start>Place the numbers</button>`;
  if (game?.phase === "show") body = `<p>${game.items.map((item) => `Box ${item.box} gets ${item.value}`).join(". ")}.</p><button type="button" data-d-hide>Hide</button>`;
  if (game?.phase === "ask") body = `<p>What number was in box ${game.ask}?</p><div class="row">${[2, 5, 9].map((n) => `<button type="button" data-d-answer="${n}">${n}</button>`).join("")}</div><p class="feedback">${game.feedback || ""}</p>`;
  return `<section class="hero"><h1>Memory master</h1>
    ${say("Watch the shelves. Then tell CHIP what was stored.")}
    ${body}
    <p><a href="#play">Back to games</a></p>
  </section>`;
}

function gameE() {
  const cards = ["LOAD 5", "ADD 3", "STORE RESULT", "OUTPUT"];
  return `<section class="hero"><h1>Build a program</h1>
    ${say("A program is a recipe. Put the cards in order, then run them.")}
    <div class="cards">${cards.map((name) => `<button type="button" data-card="${name}">${name}</button>`).join("")}</div>
    <p>Your program: ${state.program.join(" → ") || "empty"}</p>
    <div class="row">
      <button type="button" class="warm" data-run-program>Run program</button>
      <button type="button" class="alt" data-clear-program>Clear</button>
    </div>
    <p class="feedback">${state.programRun}</p>
    <p><a href="#play">Back to games</a></p>
  </section>`;
}

function gameF() {
  const parts = splitWork(80, state.challengeWorkers);
  const run = state.challenge;
  return `<section class="hero"><h1>Factory challenge</h1>
    ${say("Sort 80 apples. Choose the workers and compare the finish.")}
    <div class="row">
      ${[1, 2, 4, 8].map((n) => `<button type="button" data-challenge-n="${n}">${n}</button>`).join("")}
      <button type="button" class="alt" data-challenge-run>Start</button>
    </div>
    <p>Each worker gets: ${parts.join(", ")} apples.</p>
    <p>Remaining: ${run ? run.left : 80}. Steps used: ${run ? run.steps : 0}.</p>
    <p>With more workers, each worker has fewer apples, so the sorting finishes in fewer rounds. The split still uses the real counts above.</p>
    <p><a href="#play">Back to games</a></p>
  </section>`;
}

function progressPage() {
  const items = [
    ...TOUR.map(([id, title]) => ["tour-" + id, title]),
    ...GAMES.map(([id, title]) => ["game-" + id, "Game " + id + ": " + title]),
  ];
  return `<section class="hero"><h1>My Progress</h1>
    ${progressBar()}
    <ul>${items.map(([id, title]) => `<li>${state.progress[id] ? "Done" : "Not yet"} — ${title}</li>`).join("")}</ul>
  </section>`;
}

function route() {
  const hash = state.hash.replace(/^#/, "") || "home";
  if (hash === "home") return home();
  if (hash === "tour") return tourHome();
  if (hash === "tour/1") return chapter1();
  if (hash === "tour/2") return chapter2();
  if (hash === "tour/3") return calcView();
  if (hash === "tour/4") return chapter4();
  if (hash === "tour/5") return chapter5();
  if (hash === "tour/6") return chapter6();
  if (hash === "tour/7") return chapter7();
  if (hash === "play") return playHome();
  if (hash === "play/A") return gameA();
  if (hash === "play/B") return gameB();
  if (hash === "play/C") return gameC();
  if (hash === "play/D") return gameD();
  if (hash === "play/E") return gameE();
  if (hash === "play/F") return gameF();
  if (hash === "progress") return progressPage();
  return home();
}

function render() {
  const app = document.getElementById("app");
  const focusId = document.activeElement && document.activeElement.id;
  const focusSel = document.activeElement?.getAttribute?.("data-bit") || document.activeElement?.getAttribute?.("data-game-bit");
  app.innerHTML = route();
  if (focusId) document.getElementById(focusId)?.focus();
  else if (focusSel != null && document.activeElement) {
    /* keep page usable after switch redraw */
  }
  if (state.calcStep >= 5) mark("tour-3");
}

function readNumbers() {
  const a = document.getElementById("num-a");
  const b = document.getElementById("num-b");
  if (a) state.a = Math.max(0, Math.min(9, Number(a.value) || 0));
  if (b) state.b = Math.max(0, Math.min(9, Number(b.value) || 0));
}

function stopTimers() {
  clearInterval(state.calcTimer);
  clearInterval(state.clockTimer);
  clearInterval(state.coreTimer);
  state.calcTimer = 0;
  state.clockTimer = 0;
  state.coreTimer = 0;
}

function playCalc() {
  stopTimers();
  state.calcStep = 0;
  render();
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  state.calcTimer = setInterval(() => {
    if (state.calcStep >= STEPS.length - 1) {
      stopTimers();
      return;
    }
    state.calcStep += 1;
    render();
  }, 1100);
}

function runWorkers(total, workers, key) {
  const parts = splitWork(total, workers);
  const done = parts.map(() => 0);
  const run = { left: total, done, steps: 0, parts };
  state[key] = run;
  clearInterval(state.coreTimer);
  const tick = () => {
    let moved = 0;
    parts.forEach((count, i) => {
      if (done[i] < count) {
        done[i] += 1;
        moved += 1;
      }
    });
    run.steps += 1;
    run.left -= moved;
    if (run.left <= 0) {
      run.left = 0;
      clearInterval(state.coreTimer);
      state.coreTimer = 0;
      if (key === "challenge") mark("game-F");
      if (key === "coreRun") mark("tour-7");
    }
    render();
  };
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    while (run.left > 0) tick();
    return;
  }
  state.coreTimer = setInterval(() => {
    tick();
    if (run.left <= 0) clearInterval(state.coreTimer);
  }, 80);
  render();
}

document.getElementById("app").addEventListener("click", (event) => {
  const t = event.target.closest("button, [data-go], a");
  if (!t) return;
  if (t.dataset.go) {
    location.hash = t.dataset.go;
    return;
  }
  if (t.matches("[data-more]")) {
    state.more = !state.more;
    render();
    return;
  }
  if (t.matches("[data-order]")) {
    const input = document.getElementById("order");
    state.order = Math.max(1, Math.min(9, Number(input?.value) || 5));
    mark("tour-1");
    render();
    return;
  }
  if (t.dataset.part) {
    state.part = t.dataset.part;
    state.more = false;
    mark("tour-2");
    render();
    return;
  }
  if (t.dataset.calc === "start") {
    readNumbers();
    playCalc();
    return;
  }
  if (t.dataset.calc === "step") {
    readNumbers();
    stopTimers();
    state.calcStep = Math.min(STEPS.length - 1, state.calcStep + 1);
    render();
    return;
  }
  if (t.dataset.calc === "replay") {
    readNumbers();
    playCalc();
    return;
  }
  if (t.dataset.bit != null) {
    const i = Number(t.dataset.bit);
    state.bits[i] = state.bits[i] ? 0 : 1;
    render();
    return;
  }
  if (t.dataset.gameBit != null) {
    const i = Number(t.dataset.gameBit);
    state.gameBits[i] = state.gameBits[i] ? 0 : 1;
    render();
    return;
  }
  if (t.dataset.shelf != null) {
    const box = Number(t.dataset.shelf);
    const input = document.getElementById("mem-val");
    state.memory[box] = Math.max(0, Math.min(99, Number(input?.value) || 0));
    state.memoryAsk = box;
    render();
    return;
  }
  if (t.matches("[data-find]")) {
    state.memoryFound = true;
    if (state.memory[state.memoryAsk] != null) mark("tour-5");
    render();
    return;
  }
  if (t.matches("[data-mem-start]")) {
    state.memGame = {
      phase: "show",
      items: [
        { box: 1, value: 4 },
        { box: 3, value: 8 },
        { box: 6, value: 2 },
      ],
      ask: { box: 3, value: 8 },
      feedback: "",
    };
    render();
    return;
  }
  if (t.matches("[data-mem-hide]")) {
    state.memGame.phase = "ask";
    render();
    return;
  }
  if (t.dataset.memAnswer != null) {
    const ok = Number(t.dataset.memAnswer) === state.memGame.ask.value;
    state.memGame.feedback = ok ? "That's right! You remembered the shelf." : "Nice try! Let's look at the numbers again. Box 03 had 8.";
    if (ok) mark("tour-5");
    render();
    return;
  }
  if (t.matches("[data-bell]")) {
    state.bellStep += 1;
    mark("tour-6");
    render();
    return;
  }
  if (t.matches("[data-clock]")) {
    state.clockRun = !state.clockRun;
    clearInterval(state.clockTimer);
    if (state.clockRun) {
      const ms = Math.max(250, 900 / state.clockHz);
      state.clockTimer = setInterval(() => {
        state.bellStep += 1;
        if (state.hash === "#tour/6") render();
      }, ms);
    }
    render();
    return;
  }
  if (t.dataset.cores) {
    state.cores = Number(t.dataset.cores);
    state.coreRun = null;
    render();
    return;
  }
  if (t.matches("[data-core-run]")) {
    runWorkers(100, state.cores, "coreRun");
    return;
  }
  if (t.matches("[data-check-a]")) {
    const value = binaryValue(state.gameBits);
    const msg = document.getElementById("game-a-msg");
    if (value === state.gameTarget) {
      mark("game-A");
      state.gameAmsg = `That's right! ${state.gameBits.join("")} is ${state.gameTarget}.`;
    } else {
      state.gameAmsg = `Nice try! You made ${value}. To make ${state.gameTarget}, turn on the switches whose numbers add up to ${state.gameTarget}.`;
    }
    render();
    return;
  }
  if (t.dataset.feed) {
    state.feed.held = Number(t.dataset.feed);
    render();
    return;
  }
  if (t.dataset.bowl != null) {
    if (state.feed.held == null) return;
    state.feed.bowl[Number(t.dataset.bowl)] = state.feed.held;
    state.feed.started = false;
    render();
    return;
  }
  if (t.matches("[data-feed-start]")) {
    state.feed.started = true;
    if (state.feed.bowl[0] === 5 && state.feed.bowl[1] === 3) mark("game-B");
    render();
    return;
  }
  if (t.dataset.sort) {
    if (!state.sortPicked.includes(t.dataset.sort)) state.sortPicked.push(t.dataset.sort);
    if (state.sortPicked.length === 4) {
      const ok = state.sortPicked.join() === "Fetch,Decode,Execute,Store";
      state.sortFeedback = ok ? "That's right! The CPU fetches, decodes, executes, then stores." : "Nice try! Let's look at the cards again. Start with Fetch.";
      if (ok) mark("game-C");
    }
    render();
    return;
  }
  if (t.matches("[data-sort-reset]")) {
    state.sortPicked = [];
    state.sortFeedback = "";
    render();
    return;
  }
  if (t.matches("[data-d-start]")) {
    state.memPlay = { phase: "show", items: [{ box: 2, value: 5 }, { box: 4, value: 9 }, { box: 7, value: 2 }], ask: 4, feedback: "" };
    render();
    return;
  }
  if (t.matches("[data-d-hide]")) {
    state.memPlay.phase = "ask";
    render();
    return;
  }
  if (t.dataset.dAnswer != null) {
    const ok = Number(t.dataset.dAnswer) === 9;
    state.memPlay.feedback = ok ? "That's right! Box 4 held 9." : "Nice try! Let's look again. Box 4 held 9.";
    if (ok) mark("game-D");
    render();
    return;
  }
  if (t.dataset.card) {
    if (state.program.length < 4 && !state.program.includes(t.dataset.card)) state.program.push(t.dataset.card);
    state.programRun = "";
    render();
    return;
  }
  if (t.matches("[data-clear-program]")) {
    state.program = [];
    state.programRun = "";
    render();
    return;
  }
  if (t.matches("[data-run-program]")) {
    const ok = state.program.join() === "LOAD 5,ADD 3,STORE RESULT,OUTPUT";
    if (!ok) {
      state.programRun = "Nice try! The recipe is LOAD 5, then ADD 3, then STORE RESULT, then OUTPUT.";
    } else {
      state.programRun = "LOAD 5 → register holds 5. ADD 3 → ALU makes 8. STORE RESULT → memory keeps 8. OUTPUT → 8 apples. That's right!";
      mark("game-E");
    }
    render();
    return;
  }
  if (t.dataset.challengeN) {
    state.challengeWorkers = Number(t.dataset.challengeN);
    state.challenge = null;
    render();
    return;
  }
  if (t.matches("[data-challenge-run]")) {
    runWorkers(80, state.challengeWorkers, "challenge");
  }
});

document.getElementById("app").addEventListener("input", (event) => {
  if (event.target.id === "hz") {
    state.clockHz = Number(event.target.value) || 1;
    if (state.clockRun) {
      state.clockRun = false;
      clearInterval(state.clockTimer);
      document.querySelector("[data-clock]")?.click();
    }
  }
});

window.addEventListener("hashchange", () => {
  stopTimers();
  state.clockRun = false;
  state.hash = location.hash || "#home";
  state.more = false;
  render();
});

if (!location.hash) location.hash = "#home";
state.hash = location.hash || "#home";
render();
