// Keyboard and mouse input. Driving keys are read as held state each frame;
// one-shot actions (use item, pause, restart, start) are queued as events
// the main loop drains. Mouse clicks are reported in canvas coordinates so
// the renderer-drawn buttons can be hit-tested.

const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
};

export class Input {
  constructor(canvas, viewW, viewH) {
    this.canvas = canvas;
    this.viewW = viewW;
    this.viewH = viewH;
    this.held = { up: false, down: false, left: false, right: false };
    this.events = [];   // 'item' | 'pause' | 'restart' | 'start' | 'mute'
    this.clicks = [];   // { x, y } in view coordinates
    this.mouse = { x: -1, y: -1 };
    this.onFirstGesture = null;

    window.addEventListener('keydown', (e) => this.keyDown(e));
    window.addEventListener('keyup', (e) => this.keyUp(e));
    window.addEventListener('blur', () => {
      this.held = { up: false, down: false, left: false, right: false };
    });
    canvas.addEventListener('pointerdown', (e) => {
      this.gesture();
      const p = this.toView(e);
      this.clicks.push(p);
    });
    canvas.addEventListener('pointermove', (e) => {
      this.mouse = this.toView(e);
    });
  }

  gesture() {
    if (this.onFirstGesture) {
      const fn = this.onFirstGesture;
      this.onFirstGesture = null;
      fn();
    }
  }

  toView(e) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * this.viewW,
      y: ((e.clientY - rect.top) / rect.height) * this.viewH,
    };
  }

  keyDown(e) {
    this.gesture();
    const action = KEYMAP[e.code];
    if (action) {
      this.held[action] = true;
      e.preventDefault();
      return;
    }
    if (e.repeat) return;
    if (e.code === 'Space') { this.events.push('item'); e.preventDefault(); }
    else if (e.code === 'Enter') this.events.push('start');
    else if (e.code === 'KeyP' || e.code === 'Escape') this.events.push('pause');
    else if (e.code === 'KeyR') this.events.push('restart');
    else if (e.code === 'KeyM') this.events.push('mute');
  }

  keyUp(e) {
    const action = KEYMAP[e.code];
    if (action) {
      this.held[action] = false;
      e.preventDefault();
    }
  }

  steer() {
    return (this.held.right ? 1 : 0) - (this.held.left ? 1 : 0);
  }

  drainEvents() {
    const out = this.events;
    this.events = [];
    return out;
  }

  drainClicks() {
    const out = this.clicks;
    this.clicks = [];
    return out;
  }
}
