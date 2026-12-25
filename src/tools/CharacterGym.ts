/**
 * Character Gym (YouTube Pipeline Step 6)
 * ---------------------------------------
 * Interactive per-frame animation inspector & Unity-style translate/scale gizmo editor
 * for authoring Hurtboxes (green), Active Hitboxes (red), and High/Mid/Low Guardboxes (cyan)
 * across all 10 fighters and 21 frames. Saves live to FRAMES_STORE + exports frames.json!
 */

import Phaser from 'phaser';
import { FIGHTERS, type FighterId } from '../data/fighters';
import { FRAME_INDEX, type BoxRect, type FighterFramesFile } from '../engine/FighterEntity';
import { FRAMES_STORE } from '../scenes/GameState';

const FRAME_LIST = Object.keys(FRAME_INDEX);
type BoxLayer = 'hurtbox' | 'hitbox' | 'guard_high' | 'guard_mid' | 'guard_low';

export class CharacterGym {
  private container: HTMLElement;
  private game: Phaser.Game;
  private fighterId: FighterId = 'alle';
  private frameName = 'normal_mid';
  private activeLayer: BoxLayer = 'hitbox';
  private showAltSheet = false;
  private playing = false;
  private playTimer: number | null = null;

  private canvas!: HTMLCanvasElement;
  private ctx!: CanvasRenderingContext2D;
  private sheetImg: HTMLImageElement | HTMLCanvasElement | null = null;
  private dragMode: 'none' | 'move' | 'resize' = 'none';
  private dragStart = { x: 0, y: 0, orig: { x: 0, y: 0, w: 0, h: 0 } };
  private jsonPreview!: HTMLPreElement;

  constructor(container: HTMLElement, game: Phaser.Game) {
    this.container = container;
    this.game = game;
  }

  public mount(): void {
    this.container.innerHTML = `
      <div style="display:grid;grid-template-columns:1fr 340px;gap:14px;background:#101624;border:2px solid #334155;border-radius:6px;padding:14px;">
        <div style="display:flex;flex-direction:column;gap:10px;align-items:center;">
          <div style="width:100%;display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between;">
            <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
              <label style="font-size:11px;color:#94a3b8;">FIGHTER:
                <select id="gym-fighter" style="background:#090c14;color:#fde047;border:1px solid #475569;padding:4px 8px;border-radius:4px;font-family:inherit;font-weight:700;">
                  ${FIGHTERS.map((f) => `<option value="${f.id}">${f.name}</option>`).join('')}
                </select>
              </label>
              <label style="font-size:11px;color:#94a3b8;">FRAME:
                <select id="gym-frame" style="background:#090c14;color:#38bdf8;border:1px solid #475569;padding:4px 8px;border-radius:4px;font-family:inherit;font-weight:700;">
                  ${FRAME_LIST.map((fn, i) => `<option value="${fn}" ${fn === this.frameName ? 'selected' : ''}>#${i} ${fn}</option>`).join('')}
                </select>
              </label>
              <button id="gym-play" class="nav-btn" type="button">PLAY ANIM</button>
              <button id="gym-alt" class="nav-btn" type="button">PALETTE: P1</button>
            </div>
            <div style="font-size:11px;color:#94a3b8;">Drag inside box to MOVE &bull; Drag yellow handle to RESIZE</div>
          </div>

          <canvas id="gym-canvas" width="512" height="512" style="width:512px;height:512px;max-width:100%;background:#090c14;border:2px solid #f59e0b;image-rendering:pixelated;cursor:crosshair;"></canvas>
        </div>

        <div style="display:flex;flex-direction:column;gap:10px;font-size:11px;">
          <div style="font-weight:900;color:#fde047;font-size:13px;border-bottom:1px solid #334155;padding-bottom:6px;">
            PER-FRAME BOX GIZMO EDITOR
          </div>

          <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
            <button data-layer="hurtbox" class="nav-btn gym-layer" style="border-color:#22c55e;color:#4ade80;">HURTBOX (GREEN)</button>
            <button data-layer="hitbox" class="nav-btn gym-layer" style="border-color:#ef4444;color:#f87171;">HITBOX (RED)</button>
            <button data-layer="guard_high" class="nav-btn gym-layer" style="border-color:#38bdf8;color:#7dd3fc;">GUARD HIGH</button>
            <button data-layer="guard_mid" class="nav-btn gym-layer" style="border-color:#38bdf8;color:#7dd3fc;">GUARD MID</button>
            <button data-layer="guard_low" class="nav-btn gym-layer" style="border-color:#38bdf8;color:#7dd3fc;">GUARD LOW</button>
            <button id="gym-toggle-hit" class="nav-btn" type="button">ADD/CLEAR HITBOX</button>
          </div>

          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button id="gym-save" class="nav-btn active" type="button">SAVE LIVE</button>
            <button id="gym-export" class="nav-btn" type="button">EXPORT frames.json</button>
            <button id="gym-reset" class="nav-btn" type="button">RESET FIGHTER</button>
          </div>

          <div style="color:#94a3b8;font-size:10px;">CURRENT FRAME BOX DATA (128&times;128 px coords):</div>
          <pre id="gym-json" style="flex:1;min-height:180px;max-height:280px;overflow:auto;background:#090c14;border:1px solid #1e293b;padding:8px;border-radius:4px;color:#cbd5e1;font-size:10px;"></pre>
        </div>
      </div>
    `;

    this.canvas = this.container.querySelector('#gym-canvas') as HTMLCanvasElement;
    this.ctx = this.canvas.getContext('2d')!;
    this.jsonPreview = this.container.querySelector('#gym-json') as HTMLPreElement;

    const selFighter = this.container.querySelector('#gym-fighter') as HTMLSelectElement;
    const selFrame = this.container.querySelector('#gym-frame') as HTMLSelectElement;

    selFighter.addEventListener('change', () => {
      this.fighterId = selFighter.value as FighterId;
      this.loadSheet();
    });

    selFrame.addEventListener('change', () => {
      this.frameName = selFrame.value;
      this.draw();
    });

    this.container.querySelector('#gym-play')!.addEventListener('click', (e) => {
      this.playing = !this.playing;
      (e.currentTarget as HTMLButtonElement).textContent = this.playing ? 'STOP ANIM' : 'PLAY ANIM';
      if (this.playing) {
        this.playTimer = window.setInterval(() => {
          const nextIdx = (FRAME_LIST.indexOf(this.frameName) + 1) % FRAME_LIST.length;
          this.frameName = FRAME_LIST[nextIdx];
          selFrame.value = this.frameName;
          this.draw();
        }, 160);
      } else if (this.playTimer !== null) {
        window.clearInterval(this.playTimer);
        this.playTimer = null;
      }
    });

    this.container.querySelector('#gym-alt')!.addEventListener('click', (e) => {
      this.showAltSheet = !this.showAltSheet;
      (e.currentTarget as HTMLButtonElement).textContent = this.showAltSheet ? 'PALETTE: ALT' : 'PALETTE: P1';
      this.loadSheet();
    });

    this.container.querySelectorAll('.gym-layer').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.activeLayer = btn.getAttribute('data-layer') as BoxLayer;
        this.highlightLayerBtns();
        this.draw();
      });
    });

    this.container.querySelector('#gym-toggle-hit')!.addEventListener('click', () => {
      const fd = this.getCurrentFrameData();
      if (!fd) return;
      fd.hitbox = fd.hitbox ? null : { x: 64, y: 36, w: 52, h: 28 };
      this.activeLayer = 'hitbox';
      this.highlightLayerBtns();
      this.draw();
    });

    this.container.querySelector('#gym-save')!.addEventListener('click', (e) => {
      const file = FRAMES_STORE[this.fighterId];
      if (file) {
        localStorage.setItem(`yap_frames_${this.fighterId}`, JSON.stringify(file));
        const b = e.currentTarget as HTMLButtonElement;
        b.textContent = 'SAVED LIVE!';
        setTimeout(() => (b.textContent = 'SAVE LIVE'), 900);
      }
    });

    this.container.querySelector('#gym-export')!.addEventListener('click', () => {
      const file = FRAMES_STORE[this.fighterId];
      if (!file) return;
      const blob = new Blob([JSON.stringify(file, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${this.fighterId}_frames.json`;
      a.click();
      URL.revokeObjectURL(url);
    });

    this.container.querySelector('#gym-reset')!.addEventListener('click', async () => {
      localStorage.removeItem(`yap_frames_${this.fighterId}`);
      const resp = await fetch(`assets/fighters/${this.fighterId}/frames.json`);
      FRAMES_STORE[this.fighterId] = (await resp.json()) as FighterFramesFile;
      this.draw();
    });

    this.bindGizmoMouse();
    this.highlightLayerBtns();
    this.loadSheet();
  }

  public unmount(): void {
    if (this.playTimer !== null) {
      window.clearInterval(this.playTimer);
      this.playTimer = null;
      this.playing = false;
    }
  }

  private highlightLayerBtns(): void {
    this.container.querySelectorAll('.gym-layer').forEach((btn) => {
      const isAct = btn.getAttribute('data-layer') === this.activeLayer;
      (btn as HTMLElement).style.background = isAct ? '#24324d' : '#182236';
      (btn as HTMLElement).style.boxShadow = isAct ? 'inset 0 0 0 1px #fde047' : 'none';
    });
  }

  private getCurrentFrameData() {
    return FRAMES_STORE[this.fighterId]?.frames[this.frameName] ?? null;
  }

  private getLayerBox(): BoxRect | null {
    const fd = this.getCurrentFrameData();
    if (!fd) return null;
    if (this.activeLayer === 'hurtbox') return fd.hurtbox;
    if (this.activeLayer === 'hitbox') return fd.hitbox;
    if (this.activeLayer === 'guard_high') return fd.guard.high;
    if (this.activeLayer === 'guard_mid') return fd.guard.mid;
    return fd.guard.low;
  }

  private loadSheet(): void {
    const texKey = this.showAltSheet ? `fighter_${this.fighterId}_alt` : `fighter_${this.fighterId}`;
    if (this.game.textures.exists(texKey)) {
      const src = this.game.textures.get(texKey).getSourceImage() as HTMLImageElement | HTMLCanvasElement;
      if (src) {
        this.sheetImg = src;
        this.draw();
        return;
      }
    }
    this.sheetImg = null;
    this.draw();
    const img = new Image();
    img.onload = () => {
      this.sheetImg = img;
      this.draw();
    };
    img.src = `./assets/fighters/${this.fighterId}/${this.showAltSheet ? 'sheet_alt.png' : 'sheet.png'}`;
  }

  private bindGizmoMouse(): void {
    const toSpritePx = (e: MouseEvent) => {
      const r = this.canvas.getBoundingClientRect();
      return {
        x: Math.round(((e.clientX - r.left) / r.width) * 128),
        y: Math.round(((e.clientY - r.top) / r.height) * 128),
      };
    };

    this.canvas.addEventListener('mousedown', (e) => {
      const box = this.getLayerBox();
      if (!box) return;
      const p = toSpritePx(e);
      const nearHandle = Math.abs(p.x - (box.x + box.w)) <= 6 && Math.abs(p.y - (box.y + box.h)) <= 6;
      const inside = p.x >= box.x && p.x <= box.x + box.w && p.y >= box.y && p.y <= box.y + box.h;
      if (nearHandle) {
        this.dragMode = 'resize';
        this.dragStart = { x: p.x, y: p.y, orig: { ...box } };
      } else if (inside) {
        this.dragMode = 'move';
        this.dragStart = { x: p.x, y: p.y, orig: { ...box } };
      }
    });

    window.addEventListener('mousemove', (e) => {
      if (this.dragMode === 'none') return;
      const box = this.getLayerBox();
      if (!box) return;
      const p = toSpritePx(e);
      const dx = p.x - this.dragStart.x;
      const dy = p.y - this.dragStart.y;
      if (this.dragMode === 'move') {
        box.x = Math.max(0, Math.min(128 - box.w, this.dragStart.orig.x + dx));
        box.y = Math.max(0, Math.min(128 - box.h, this.dragStart.orig.y + dy));
      } else {
        box.w = Math.max(8, Math.min(128 - box.x, this.dragStart.orig.w + dx));
        box.h = Math.max(8, Math.min(128 - box.y, this.dragStart.orig.h + dy));
      }
      this.draw();
    });

    window.addEventListener('mouseup', () => {
      this.dragMode = 'none';
    });
  }

  private draw(): void {
    const ctx = this.ctx;
    const S = 4; // 128 * 4 = 512
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, 512, 512);

    // Subtle 8px pixel-art grid + floor baseline at y=120
    ctx.strokeStyle = 'rgba(148,163,184,0.12)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 128; i += 8) {
      ctx.beginPath(); ctx.moveTo(i * S, 0); ctx.lineTo(i * S, 512); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i * S); ctx.lineTo(512, i * S); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(250,204,21,0.5)';
    ctx.beginPath(); ctx.moveTo(0, 120 * S); ctx.lineTo(512, 120 * S); ctx.stroke();

    // Draw crisp 128x128 sprite frame zoomed 4x
    const fIdx = FRAME_INDEX[this.frameName] ?? 0;
    if (this.sheetImg) {
      ctx.drawImage(this.sheetImg, fIdx * 128, 0, 128, 128, 0, 0, 512, 512);
    }

    const fd = this.getCurrentFrameData();
    if (!fd) return;

    const drawBox = (box: BoxRect | null, stroke: string, fill: string, selected: boolean) => {
      if (!box) return;
      ctx.fillStyle = fill;
      ctx.strokeStyle = stroke;
      ctx.lineWidth = selected ? 3 : 1.5;
      ctx.fillRect(box.x * S, box.y * S, box.w * S, box.h * S);
      ctx.strokeRect(box.x * S, box.y * S, box.w * S, box.h * S);
      if (selected) {
        // Unity-style bottom-right scale gizmo handle
        ctx.fillStyle = '#facc15';
        ctx.fillRect((box.x + box.w) * S - 6, (box.y + box.h) * S - 6, 12, 12);
        ctx.strokeStyle = '#090c14';
        ctx.strokeRect((box.x + box.w) * S - 6, (box.y + box.h) * S - 6, 12, 12);
      }
    };

    drawBox(fd.hurtbox, '#22c55e', 'rgba(34,197,94,0.18)', this.activeLayer === 'hurtbox');
    drawBox(fd.guard.high, '#38bdf8', 'rgba(56,189,248,0.10)', this.activeLayer === 'guard_high');
    drawBox(fd.guard.mid, '#0ea5e9', 'rgba(14,165,233,0.10)', this.activeLayer === 'guard_mid');
    drawBox(fd.guard.low, '#0284c7', 'rgba(2,132,199,0.10)', this.activeLayer === 'guard_low');
    drawBox(fd.hitbox, '#ef4444', 'rgba(239,68,68,0.28)', this.activeLayer === 'hitbox');

    this.jsonPreview.textContent = JSON.stringify(fd, null, 2);
  }
}
