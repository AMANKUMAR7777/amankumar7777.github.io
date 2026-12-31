// All the words and links on the site. The pages are generated from this file.

export const SITE = 'https://amankumar7777.github.io/';
export const EMAIL = 'aman.build@proton.me';
export const PROFILES = [
  ['GitHub', 'https://github.com/AMANKUMAR7777'],
  ['LinkedIn', 'https://www.linkedin.com/in/amankumar-builds/'],
  ['X', 'https://x.com/AMANKUM49168830'],
];

const gh = (repo) => `https://github.com/AMANKUMAR7777/${repo}`;

export const featured = [
  {
    id: 'honelm',
    name: 'HoneLM',
    code: gh('HoneLM'),
    stack: ['Python', 'Ollama'],
    kind: 'Verification for small language models',
    text: 'Makes small language models check their own work. On my 80-case benchmark, Llama 3.2 1B went from 70% correct to 92.5% with no fine-tuning. The checking makes each answer take about 1.7 times as long.',
    model: 'Rough stone is one pass. The ring is HoneLM, checking and polishing.',
    // every benchmark case: b right in one pass, f fixed by HoneLM, x still wrong
    cases: 'xbbbbxxbfbbfxbfbbxbbbbbbbfbxbfbbbbbbbbbbbbbbbbbbbbbfbbbbbbfbbbbfbfbffffffffbbbfb',
    points: [
      ['It routes each question first', 'Maths, questions about a supplied text, plain facts and structured JSON fail in different ways, so each gets its own checking pipeline.'],
      ['Maths is worked out more than once', 'The model answers two or three times. If the answers disagree, a sandboxed calculator settles it.'],
      ['JSON is validated, then repaired', 'A schema check finds the exact fault and the model is asked to fix only that. Correct answers in this group went from 9 of 20 to 20 of 20.'],
    ],
    table: {
      caption: 'Correct answers with Llama 3.2 1B, 20 cases in each group',
      head: ['Group', 'One pass', 'HoneLM'],
      rows: [
        ['Maths and reasoning', '12', '15'],
        ['Answering from a text', '17', '19'],
        ['Facts and false premises', '18', '20'],
        ['Structured JSON', '9', '20'],
        ['All 80', '56', '74'],
      ],
    },
  },
  {
    id: 'lumenquill',
    name: 'Lumenquill',
    code: gh('lumenquill'),
    stack: ['Rust', 'UCI'],
    kind: 'Chess engine in Rust',
    text: 'A chess engine built on Reckless 0.9.0. I changed how the search uses memory and how it manages the clock, so it keeps to its deadline from the very first pass.',
    model: 'A pawn on its way to becoming a queen.', act: 'Promote the pawn',
    points: [
      ['Less memory per move', 'Each opening move stores its best line in a compact form, and every search thread reuses one scratch table.'],
      ['A stricter clock', 'Deadlines apply from the first search pass, and the engine checks them more often when time is short.'],
      ['Works with ordinary chess apps', 'It speaks UCI, so any compatible chess program can use it. Chess960 and multiple best lines are supported.'],
    ],
    note: 'Lumenquill stands on the work of the Reckless authors and contributors, who wrote the original engine and its evaluation. It is released under the GNU AGPL version 3.',
  },
  {
    id: 'billet',
    name: 'Billet',
    code: gh('billet-llm-trainer'),
    stack: ['Python', 'JavaScript', 'QLoRA'],
    kind: 'Local fine-tuning studio',
    text: 'Fine-tune small open models on your own graphics card or processor. Drop in a dataset, pick a model and watch the loss fall live. The 4-bit mode is tested on 4 GB graphics cards.',
    model: 'The metal block is the frozen model. The glowing strips are the small part that gets trained.', act: 'Open the block',
    points: [
      ['Drop in almost any dataset', 'It reads JSONL, JSON, CSV and plain text, and works out whether the data is instructions, chat, questions or raw text.'],
      ['Made for small cards', 'Four-bit QLoRA runs on 4 GB of video memory. Without a graphics card it falls back to the processor.'],
      ['Try it before you export it', 'Test the trained adapter in the browser, then merge it into one standalone model file.'],
    ],
  },
  {
    id: 'glsl-stress',
    name: 'GLSL Stress',
    code: gh('GLSL-Stress'),
    demo: 'https://glsl-stress.vercel.app',
    stack: ['WebGL', 'GLSL', 'JavaScript'],
    kind: 'GPU stress test in the browser',
    text: 'A graphics card stress test that runs in the browser. It ray-marches one of six fractals, tracks frame pacing, and lets you rewrite the shader while it runs.',
    model: 'A Mandelbulb, one of the six fractals, being ray-marched on your graphics card.', act: 'Shake it',
    points: [
      ['Six fractals, six kinds of load', 'Mandelbulb, Menger, Julia 4D, Gyroid, Sierpinski and Apollonian each lean on a different part of the graphics card.'],
      ['Repeatable benchmarks', 'Fixed runs of 10, 30 or 60 seconds report average and 1% low frame rates, frame times and how well speed holds as the card heats up.'],
      ['Edit the shader live', 'Change the distance function in the built-in editor and recompile without leaving the page.'],
    ],
  },
  {
    id: 'paper-drive',
    name: 'Paper Drive Storage',
    code: gh('PDS-Paper-Drive-Storage-'),
    stack: ['Python', 'Reed-Solomon'],
    kind: 'File storage on printed paper',
    text: 'Stores real files on printed paper, up to about 550 KB on one A4 page. Eight colors carry three bits per cell, and error correction recovers the file from a smudged or crooked scan.',
    model: 'Printed cells lifting off the page. Move across the sheet to raise them.', act: 'Send a ripple',
    points: [
      ['Three bits in every cell', 'Using eight colors instead of black and white triples what one page can hold.'],
      ['It survives damage', 'Reed-Solomon error correction rebuilds the file when the paper is slightly smudged, scratched or folded.'],
      ['The scan can be crooked', 'The decoder finds the corner markers and flattens the picture before reading it.'],
    ],
  },
  {
    id: 'gigapixelcam',
    name: 'GigapixelCam',
    code: gh('gigapixel-camera'),
    stack: ['Flutter', 'Dart', 'Android'],
    kind: 'Stitching camera for Android',
    text: 'An Android camera that stitches overlapping shots into one huge photo. Five 50 MP frames can make a 250 MP picture, and the phone takes each shot itself once you are lined up and steady.',
    model: 'A five-blade iris. Five shots make one picture.', act: 'Take a shot',
    points: [
      ['It takes the shots for you', 'The motion sensors follow your aim. Line up with the next target, hold still, and the camera fires.'],
      ['Seams are feathered away', 'Neighbouring frames overlap by about a quarter, and the app blends across that band in the background.'],
      ['Zoom right in', 'The built-in viewer goes up to 40 times, and full-size files are saved to the phone.'],
    ],
  },
  {
    id: 'pi-cpu-gpu',
    name: 'Pi CPU vs GPU',
    code: gh('pi-cpu-gpu'),
    stack: ['Rust', 'wgpu', 'WGSL'],
    kind: 'Processor against graphics card',
    text: 'A race to work out hexadecimal digits of π. Each digit can be found without the ones before it, so the graphics card works on thousands at once. For 8,000 digits my GTX 1650 took 0.38 seconds and one processor core took 12.6.',
    model: 'The race for 8,000 digits, replayed at real speed.', act: 'Run it again',
    race: [['One CPU core', 12.585, '12.6 s'], ['Four CPU cores', 3.396, '3.4 s'], ['GTX 1650', 0.38352, '0.38 s']],
    points: [
      ['A formula that skips ahead', 'The Bailey, Borwein and Plouffe formula gives any hexadecimal digit of π directly, so the work splits perfectly.'],
      ['Three contenders', 'One processor core, every processor core through rayon, and a WGSL compute shader on the graphics card.'],
      ['The gap grows with the job', 'The card was 6 times faster than one core at 500 digits and 32.8 times faster at 8,000.'],
    ],
    table: {
      caption: 'Time to compute the digits, Intel i5-4570 and GTX 1650',
      head: ['Digits', 'One core', 'Four cores', 'Graphics card'],
      rows: [
        ['500', '32 ms', '15 ms', '5 ms'],
        ['2,000', '648 ms', '178 ms', '25 ms'],
        ['8,000', '12.6 s', '3.4 s', '0.38 s'],
      ],
    },
  },
  {
    id: 'siftai',
    name: 'SiftAI',
    code: gh('SiftAI'),
    stack: ['Python', 'Ollama', 'SQLite'],
    kind: 'File organizer with a local model',
    text: 'Sorts a messy folder by what is inside the files, using a model on your own computer. You see every move before it happens, you can undo the batch, and nothing is ever deleted.',
    model: 'Loose files finding their stacks, and going back when you undo.', act: 'Sort the files',
    points: [
      ['Folders that mean something', 'Files land in places like Financial Records or Python Scripts rather than one big Documents folder.'],
      ['You approve every move', 'Preview and rename the proposed folders first. One click puts a whole batch back where it was.'],
      ['It works without a model too', 'If Ollama is not running, a built-in rule engine does the sorting.'],
    ],
  },
];

export const games = [
  {
    name: 'Hard Shoulder',
    href: '/realistic-game/',
    img: 'hard-shoulder',
    text: 'Ride a motorcycle around a 32 km wide island of mountains, farmland, towns and motorway traffic, in sun, rain or at night.',
    action: 'Ride',
  },
  {
    name: 'RAVE34',
    href: '/rave34/',
    code: gh('rave34'),
    img: 'rave34',
    text: 'A winter night rally through an endless snowy forest, with drifting and engine sound synthesized as you drive.',
    action: 'Drive',
  },
];

export const groups = [
  ['AI', [
    { name: 'TokenFoundry', code: gh('TokenFoundry'), stack: 'Python, Qt', text: 'A Windows workspace for coding with local models. You review every edit before it touches the disk.' },
    { name: 'ForgeSheet', code: gh('forgesheet'), stack: 'JavaScript, Ollama', text: 'Turns PDFs, notes and documents into fine-tuning datasets.' },
  ]],
  ['Systems', [
    { name: 'YouTube Remote', code: gh('youtube-remote'), stack: 'JavaScript', text: 'Makes your phone a remote for the YouTube video playing on your PC.' },
    { name: 'SocketWatts', code: gh('socket-watts'), stack: 'C#, .NET', text: 'A small Windows meter for live wall and component power.' },
    { name: 'Pi Birthday Finder', code: gh('pi-birthday-finder'), stack: 'Rust', text: 'Finds your birth date inside the digits of π.' },
    { name: 'sys-mon', code: gh('sys-mon'), stack: 'Python', text: 'A terminal monitor for processor, memory, disk and network.' },
    { name: 'fapt', code: gh('fapt'), stack: 'Bash', text: 'Short commands for everyday apt work on Debian and Ubuntu.' },
  ]],
  ['Web and graphics', [
    { name: 'RTX 5090 Editorial', demo: '/rtx-5090-editorial/', code: gh('rtx-5090-editorial'), stack: 'TypeScript, GSAP', text: 'An unofficial product story, made as a study in scroll-driven layout.' },
    { name: 'Gardenia in Bloom', demo: '/gardenia-in-bloom/', code: gh('gardenia-in-bloom'), stack: 'JavaScript', text: 'A gardenia that branches and opens in your browser.' },
    { name: 'Trigger Rumble', demo: '/trigger-rumble/', code: gh('trigger-rumble'), stack: 'Gamepad API', text: 'Feel your gamepad triggers push back, with sound you steer.' },
    { name: 'CSS Animation Studio', demo: 'https://css-animation-studio-seven.vercel.app', code: gh('CssAnimationStudio'), stack: 'JavaScript', text: 'Shape an easing curve by hand, preview it and copy the CSS.' },
    { name: 'macOS Web UI', demo: 'https://mac-os-three.vercel.app', code: gh('MacOS'), stack: 'JavaScript', text: 'A desktop in the browser, with working windows and a dock.' },
    { name: 'BRAT Generator', demo: 'https://brat-generator-ashen.vercel.app', code: gh('bratGenerator'), stack: 'JavaScript', text: 'Type a few words and get a poster.' },
    { name: 'LinkDeck', code: gh('linkdeck'), stack: 'TypeScript', text: 'A link shortener with click analytics built in.' },
    { name: 'Neuroplasticity', code: gh('neuroplasticity'), stack: '3D web', text: 'A 3D map of the skills you are practising.' },
  ]],
];

export const faq = [
  ['Who is Aman Kumar?', 'Aman Kumar is a developer and Class 11 student in India, known as AMANKUMAR7777 on GitHub. Aman publishes local AI tools, Rust programs, shaders and browser games there.'],
  ['What does Aman Kumar build?', 'Mostly software that runs on your own machine instead of a server. HoneLM makes small language models check their answers, SiftAI sorts files with a local model, Lumenquill plays chess, and Paper Drive Storage keeps files on printed paper.'],
  ['Which languages does Aman use?', 'Python, Rust, JavaScript and TypeScript for most projects, GLSL and WGSL for graphics, and Dart, C# and Bash where they fit.'],
  ['How do I get in touch?', `Email ${EMAIL}. Aman is open to working together on local AI tools, Rust and systems projects, or a creative website.`],
];
