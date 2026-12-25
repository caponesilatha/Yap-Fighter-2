import type { AttackHeight } from '../data/rules';

export interface PlayerInputState {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  block: boolean;
  normalPressed: boolean;
  heavyPressed: boolean;
  throwPressed: boolean;
  superPressed: boolean;
  pausePressed: boolean;
  height: AttackHeight;
}

export class InputManager {
  private keys = new Set<string>();
  private prevKeys = new Set<string>();
  private prevPadButtons: Map<number, boolean[]> = new Map();
  private padBadgeEl: HTMLElement | null = null;

  constructor() {
    this.padBadgeEl = document.getElementById('gamepad-badge');

    const blockScroll = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space']);
    window.addEventListener(
      'keydown',
      (e) => {
        if (blockScroll.has(e.code) && document.activeElement?.tagName !== 'INPUT') {
          e.preventDefault();
        }
        this.keys.add(e.code);
      },
      { passive: false }
    );
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
  }

  public isKeyDown(code: string): boolean {
    return this.keys.has(code);
  }

  public isKeyJustPressed(code: string): boolean {
    return this.keys.has(code) && !this.prevKeys.has(code);
  }

  private getConnectedPads(): Gamepad[] {
    if (!navigator.getGamepads) return [];
    const list = navigator.getGamepads();
    const out: Gamepad[] = [];
    for (let i = 0; i < list.length; i++) {
      const gp = list[i];
      if (gp && gp.connected) out.push(gp);
    }
    return out;
  }

  public updateGamepadBadge(): void {
    if (!this.padBadgeEl) return;
    const pads = this.getConnectedPads();
    if (pads.length === 0) {
      this.padBadgeEl.textContent = 'PS5 Gamepads: 0 connected (Keyboard active)';
    } else if (pads.length === 1) {
      this.padBadgeEl.textContent = 'PS5 Gamepads: P1 Connected (DualSense / Standard)';
    } else {
      this.padBadgeEl.textContent = `PS5 Gamepads: P1 & P2 Connected (${pads.length})`;
    }
  }

  private readGamepad(slot: 0 | 1): Partial<PlayerInputState> {
    const pads = this.getConnectedPads();
    const gp = pads[slot];
    if (!gp) return {};

    const prev = this.prevPadButtons.get(slot) ?? [];
    const btn = (idx: number) => Boolean(gp.buttons[idx]?.pressed);
    const just = (idx: number) => btn(idx) && !prev[idx];

    const axX = gp.axes[0] ?? 0;
    const axY = gp.axes[1] ?? 0;

    // Standard PS5 DualSense browser mapping:
    // 0 = Cross (Throwable), 1 = Circle (Heavy), 2 = Square (Normal), 3 = Triangle (Super)
    // 4 = L1 (Block), 5 = R1 (Block), 9 = Options (Pause)
    // 12/13/14/15 = D-pad Up/Down/Left/Right
    return {
      left: btn(14) || axX < -0.4,
      right: btn(15) || axX > 0.4,
      up: btn(12) || axY < -0.5,
      down: btn(13) || axY > 0.5,
      block: btn(4) || btn(5),
      throwPressed: just(0),
      heavyPressed: just(1),
      normalPressed: just(2),
      superPressed: just(3),
      pausePressed: just(9),
    };
  }

  public getPlayerInput(slot: 0 | 1, allowSharedArrowsForP1 = false): PlayerInputState {
    const gp = this.readGamepad(slot);

    let left = false;
    let right = false;
    let up = false;
    let down = false;
    let block = false;
    let normalPressed = false;
    let heavyPressed = false;
    let throwPressed = false;
    let superPressed = false;

    if (slot === 0) {
      // Section 3 exact P1 keys: A/D, W, S, F Normal, T Heavy, R Super, H Throwable, G Block
      left = this.isKeyDown('KeyA') || (allowSharedArrowsForP1 && this.isKeyDown('ArrowLeft'));
      right = this.isKeyDown('KeyD') || (allowSharedArrowsForP1 && this.isKeyDown('ArrowRight'));
      up = this.isKeyDown('KeyW') || (allowSharedArrowsForP1 && this.isKeyDown('ArrowUp'));
      down = this.isKeyDown('KeyS') || (allowSharedArrowsForP1 && this.isKeyDown('ArrowDown'));
      block = this.isKeyDown('KeyG');
      normalPressed = this.isKeyJustPressed('KeyF');
      heavyPressed = this.isKeyJustPressed('KeyT');
      superPressed = this.isKeyJustPressed('KeyR');
      throwPressed = this.isKeyJustPressed('KeyH');
    } else {
      // Section 3 exact P2 keys: Arrows, I Normal, U Heavy, L Super, P Throwable, O Block
      left = this.isKeyDown('ArrowLeft');
      right = this.isKeyDown('ArrowRight');
      up = this.isKeyDown('ArrowUp');
      down = this.isKeyDown('ArrowDown');
      block = this.isKeyDown('KeyO');
      normalPressed = this.isKeyJustPressed('KeyI');
      heavyPressed = this.isKeyJustPressed('KeyU');
      superPressed = this.isKeyJustPressed('KeyL');
      throwPressed = this.isKeyJustPressed('KeyP');
    }

    const finalLeft = left || Boolean(gp.left);
    const finalRight = right || Boolean(gp.right);
    const finalUp = up || Boolean(gp.up);
    const finalDown = down || Boolean(gp.down);
    const finalBlock = block || Boolean(gp.block);

    // Section 3: holding up = high, down = low, neither = middle
    const height: AttackHeight = finalDown ? 'low' : finalUp ? 'high' : 'mid';

    return {
      left: finalLeft,
      right: finalRight,
      up: finalUp,
      down: finalDown,
      block: finalBlock,
      normalPressed: normalPressed || Boolean(gp.normalPressed),
      heavyPressed: heavyPressed || Boolean(gp.heavyPressed),
      throwPressed: throwPressed || Boolean(gp.throwPressed),
      superPressed: superPressed || Boolean(gp.superPressed),
      pausePressed: this.isKeyJustPressed('Escape') || Boolean(gp.pausePressed),
      height,
    };
  }

  public endFrame(): void {
    this.prevKeys = new Set(this.keys);
    const pads = this.getConnectedPads();
    for (let slot = 0; slot < 2; slot++) {
      const gp = pads[slot];
      if (gp) {
        this.prevPadButtons.set(
          slot,
          gp.buttons.map((b) => Boolean(b?.pressed))
        );
      }
    }
    this.updateGamepadBadge();
  }
}

export const INPUT = new InputManager();
