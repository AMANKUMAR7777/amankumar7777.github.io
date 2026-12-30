// All project content lives here. The page HTML is generated from it at build time.
const gh = (repo) => `https://github.com/AMANKUMAR7777/${repo}`;

// The first eight each get a full screen and a 3D model (see forms.js, same order).
export const featured = [
  {
    id: 'honelm', name: 'HoneLM', side: 'left', stack: 'Python, Ollama', code: gh('HoneLM'),
    text: 'Makes small language models check their own work. On my 80-case benchmark, Llama 3.2 1B went from 70% correct to 92.5% with no fine-tuning. The extra checking makes each answer take about 1.7 times as long.',
    model: 'All 80 test cases. The six orange ones are still wrong.',
  },
  {
    id: 'lumenquill', name: 'Lumenquill', side: 'right', stack: 'Rust', code: gh('lumenquill'),
    text: 'A chess engine built on Reckless 0.9.0. I changed how the search uses memory and how it manages the clock, so it keeps to its deadline from the very first pass.',
    model: 'A king, and one line of play in orange. The engine keeps a compact line like this for every opening move it searches.',
  },
  {
    id: 'billet', name: 'Billet', side: 'left', stack: 'JavaScript, Python, LoRA and QLoRA', code: gh('billet-llm-trainer'),
    text: 'Fine-tune small open models on your own GPU or CPU. Drop in a dataset, pick a model and watch the loss curve live. The 4-bit mode is tested on 4 GB graphics cards.',
    model: 'The block is the frozen model. The orange strips are the LoRA adapter, the only part that gets trained.',
  },
  {
    id: 'glsl-stress', name: 'GLSL Stress', side: 'right', stack: 'JavaScript, WebGL, GLSL', code: gh('GLSL-Stress'), demo: 'https://glsl-stress.vercel.app',
    text: 'A graphics card stress test that runs in the browser. It ray-marches one of six fractals, tracks frame pacing, and lets you rewrite the shader while it runs.',
    model: 'A Menger sponge, one of the six fractals.',
  },
  {
    id: 'paper-drive', name: 'Paper Drive Storage', side: 'left', stack: 'Python', code: gh('PDS-Paper-Drive-Storage-'),
    text: 'Stores files on printed paper, up to about 550 KB on one A4 page. Eight colors carry three bits per cell, and error correction recovers the file from a smudged or crooked scan.',
    model: 'One printed page. The orange corners let the decoder find the sheet and flatten it.',
  },
  {
    id: 'gigapixelcam', name: 'GigapixelCam', side: 'right', stack: 'Dart, Flutter, Android', code: gh('gigapixel-camera'),
    text: 'An Android camera that stitches overlapping shots into one huge photo. Five 50 MP frames can make a 250 MP picture, and the phone takes each shot itself once you are lined up and steady.',
    model: 'Five overlapping frames, one picture.',
  },
  {
    id: 'pi-cpu-gpu', name: 'Pi CPU vs GPU', side: 'left', stack: 'Rust, WGSL compute shaders', code: gh('pi-cpu-gpu'),
    text: 'A race between processor and graphics card to work out hexadecimal digits of π. Each digit can be found without the ones before it, so the graphics card can work on thousands at once.',
    model: 'The first 620 hex digits of π. Taller bars are bigger digits, and every F is orange.',
  },
  {
    id: 'siftai', name: 'SiftAI', side: 'right', stack: 'Python, Ollama', code: gh('SiftAI'),
    text: 'Sorts a messy folder by what is inside the files, using a model on your own computer. You see every move before it happens, you can undo the batch, and nothing is ever deleted.',
    model: 'Loose files above, sorted folders below. Follow the orange ones.',
  },
];

export const groups = { ai: 'AI', systems: 'Systems', web: 'Web and graphics' };

export const more = [
  { name: 'RAVE34', group: 'web', stack: 'TypeScript, Three.js', code: gh('rave34'), text: 'A first-person winter night rally game with snow, drifting and procedural engine sound.' },
  { name: 'TokenFoundry', group: 'ai', stack: 'Python, Qt, Ollama', code: gh('TokenFoundry'), text: 'A Windows workspace for coding with local models. You review every edit before it touches the disk.' },
  { name: 'ForgeSheet', group: 'ai', stack: 'JavaScript, Ollama', code: gh('forgesheet'), text: 'Turns PDFs, notes and documents into fine-tuning datasets.' },
  { name: 'YouTube Remote', group: 'systems', stack: 'Local web app', code: gh('youtube-remote'), text: 'Makes your phone a remote for the YouTube video playing on your PC, over home Wi-Fi.' },
  { name: 'RTX 5090 Editorial', group: 'web', stack: 'TypeScript, GSAP', code: gh('rtx-5090-editorial'), demo: 'https://amankumar7777.github.io/rtx-5090-editorial/', text: 'An unofficial product story, made as a study in scroll-driven layout.' },
  { name: 'Gardenia in Bloom', group: 'web', stack: 'JavaScript, Canvas', code: gh('gardenia-in-bloom'), demo: 'https://amankumar7777.github.io/gardenia-in-bloom/', text: 'A gardenia that branches and opens in your browser.' },
  { name: 'SocketWatts', group: 'systems', stack: 'C#, .NET', code: gh('socket-watts'), text: 'A small Windows meter that shows wall and component power every two seconds.' },
  { name: 'Trigger Rumble', group: 'web', stack: 'Gamepad API, Web Audio', code: gh('trigger-rumble'), demo: 'https://amankumar7777.github.io/trigger-rumble/', text: 'Feel your gamepad triggers push back, with sound you steer using the left stick.' },
  { name: 'Pi Birthday Finder', group: 'systems', stack: 'Rust', code: gh('pi-birthday-finder'), text: 'Finds your birth date inside the digits of π.' },
  { name: 'Neuroplasticity', group: 'web', stack: '3D web', code: gh('neuroplasticity'), text: 'A 3D map of the skills you are practicing.' },
  { name: 'LinkDeck', group: 'web', stack: 'TypeScript', code: gh('linkdeck'), text: 'A link shortener with click analytics built in.' },
  { name: 'Atom Simulation', group: 'systems', stack: 'Python', code: gh('Atom-simulation-'), text: 'An interactive model of atomic structure and orbital motion.' },
  { name: 'sys-mon', group: 'systems', stack: 'Python', code: gh('sys-mon'), text: 'A terminal monitor for processor cores, memory, disk and network.' },
  { name: 'fapt', group: 'systems', stack: 'Bash', code: gh('fapt'), text: 'Single-letter shortcuts for apt on Debian and Ubuntu.' },
  { name: 'CSS Animation Studio', group: 'web', stack: 'JavaScript, CSS', code: gh('CssAnimationStudio'), demo: 'https://css-animation-studio-seven.vercel.app', text: 'Shape an easing curve by hand, preview it and copy the CSS.' },
  { name: 'Animated Webpage', group: 'web', stack: 'JavaScript, CSS', code: gh('animatedWebpage'), demo: 'https://animated-webpage-six.vercel.app', text: 'An early study in page transitions and scroll motion.' },
  { name: 'macOS Web UI', group: 'web', stack: 'HTML, CSS, JavaScript', code: gh('MacOS'), demo: 'https://mac-os-three.vercel.app', text: 'A desktop in the browser, with working windows and a dock.' },
  { name: 'BRAT Generator', group: 'web', stack: 'JavaScript', code: gh('bratGenerator'), demo: 'https://brat-generator-ashen.vercel.app', text: 'Type a few words and get a poster.' },
  { name: 'Two-Person Chat', group: 'web', stack: 'React', code: gh('two-person-chat'), text: 'A small chat app for exactly two people.' },
];
