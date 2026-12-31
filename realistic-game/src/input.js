// Keyboard, touch pads, phone tilt and gamepad all end up as {steer, throttle, brake}.
export class Input {
  constructor(el) {
    this.steer = 0; this.throttle = 0; this.brake = 0; this.keys = new Set(); this.touch = { steer: 0, throttle: 0, brake: 0 }; this.mode = 'touch'; this.tilt = 0; this.actions = {};
    addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey || e.altKey) return; if (/^(Arrow|Space)/.test(e.code) && !/BUTTON|INPUT/.test(document.activeElement?.tagName)) e.preventDefault(); if (!e.repeat) this.actions[e.code]?.(); this.keys.add(e.code); });
    addEventListener('keyup', e => this.keys.delete(e.code)); addEventListener('blur', () => { this.keys.clear(); this.release(); });
    const knob = el.steer.querySelector('i'); this.pads = [];
    const pad = (n, down, move, up) => { let id = null; const end = e => { if (e && e.pointerId !== id) return; id = null; n.classList.remove('on'); up(); }; n.addEventListener('pointerdown', e => { e.preventDefault(); if (id !== null) return; id = e.pointerId; try { n.setPointerCapture(id); } catch { /* synthetic events */ } n.classList.add('on'); down(e); }); n.addEventListener('pointermove', e => { if (e.pointerId === id) move(e); }); n.addEventListener('pointerup', end); n.addEventListener('pointercancel', end); n.addEventListener('contextmenu', e => e.preventDefault()); this.pads.push(() => { id = null; n.classList.remove('on'); up(); }); };
    let x0 = 0; const span = () => Math.min(110, el.steer.clientWidth * .36); const set = e => { const v = Math.max(-1, Math.min(1, (e.clientX - x0) / span())); this.touch.steer = Math.sign(v) * Math.abs(v) ** 1.35; knob.style.transform = `translateX(${v * span()}px)`; };
    pad(el.steer, e => { const r = el.steer.getBoundingClientRect(), c = r.left + r.width / 2; x0 = Math.abs(e.clientX - c) < r.width * .3 ? e.clientX : c; set(e); }, set, () => { this.touch.steer = 0; knob.style.transform = ''; });
    for (const k of ['throttle', 'brake']) { const n = el[k], f = e => { const r = n.getBoundingClientRect(); const v = Math.max(.35, Math.min(1, 1.25 - (e.clientY - r.top) / r.height)); this.touch[k] = v; n.style.setProperty('--v', v); }; pad(n, f, f, () => { this.touch[k] = 0; n.style.setProperty('--v', 0); }); }
  }
  release() { this.pads.forEach(f => f()); }
  async enableTilt() {
    try { const D = window.DeviceOrientationEvent; if (!D) return false; if (D.requestPermission && await D.requestPermission() !== 'granted') return false; } catch { return false; }
    if (this.tiltOn) return true; return new Promise(res => { let seen = false; addEventListener('deviceorientation', e => { if (e.beta === null) return; seen = true; const a = (screen.orientation?.angle ?? window.orientation ?? 0); const r = a === 90 ? e.beta : a === 270 || a === -90 ? -e.beta : a === 180 ? -e.gamma : e.gamma; const v = Math.max(-1, Math.min(1, r / 26)); this.tilt = Math.abs(v) < .05 ? 0 : v; this.tiltOn = true; }); setTimeout(() => res(seen), 700); });
  }
  read(dt) {
    const K = c => this.keys.has(c) ? 1 : 0; let s = (K('ArrowRight') || K('KeyD')) - (K('ArrowLeft') || K('KeyA')), t = K('ArrowUp') || K('KeyW'), b = K('ArrowDown') || K('KeyS') || K('Space');
    s += this.mode === 'tilt' ? this.tilt : this.touch.steer; t = Math.max(t, this.touch.throttle); b = Math.max(b, this.touch.brake);
    for (const g of navigator.getGamepads?.() || []) if (g) { const x = g.axes[0] || 0; if (Math.abs(x) > .1) s += x; t = Math.max(t, g.buttons[7]?.value || 0); b = Math.max(b, g.buttons[6]?.value || 0); }
    s = Math.max(-1, Math.min(1, s)); const k = (a, x, r) => a + (x - a) * Math.min(1, dt * r); this.steer = k(this.steer, s, 9); this.throttle = k(this.throttle, t, 7); this.brake = k(this.brake, b, 10); return this;
  }
}
