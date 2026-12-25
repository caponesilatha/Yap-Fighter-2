/**
 * Playground Live Tuning Bar (YouTube Pipeline Step 7)
 * ----------------------------------------------------
 * Mounted directly beneath the live Phaser FightScene in Playground mode:
 * - Swap P1 fighter, Dummy fighter, and Arena on the fly
 * - Set Training Dummy behavior (Idle, Block High/Mid/Low, Jump, Attack)
 * - Live sliders for P1 HP/STR/DEX/STA + global Section 5 combat formulas
 */

import Phaser from 'phaser';
import { ARENAS, type ArenaId } from '../data/arenas';
import { FIGHTERS, FIGHTER_MAP, type FighterId } from '../data/fighters';
import { LIVE_RULES, resetLiveRules } from '../data/rules';
import type { FightScene } from '../scenes/FightScene';
import { GAME_STATE } from '../scenes/GameState';

export class PlaygroundPanel {
  private container: HTMLElement;
  private game: Phaser.Game;

  constructor(container: HTMLElement, game: Phaser.Game) {
    this.container = container;
    this.game = game;
  }

  private getFightScene(): FightScene | null {
    return (this.game.scene.getScene('FightScene') as FightScene) ?? null;
  }

  public mount(): void {
    const p1Def = FIGHTER_MAP[GAME_STATE.p1Id];
    this.container.innerHTML = `
      <div style="background:#101624;border:2px solid #38bdf8;border-radius:6px;padding:12px;display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:12px;font-size:11px;">
        <div style="display:flex;flex-direction:column;gap:6px;">
          <div style="font-weight:900;color:#38bdf8;">PLAYGROUND ARENA &amp; DUMMY</div>
          <label>P1 Fighter:
            <select id="pg-p1" style="background:#090c14;color:#fde047;border:1px solid #475569;padding:3px 6px;border-radius:3px;">
              ${FIGHTERS.map((f) => `<option value="${f.id}" ${f.id === GAME_STATE.p1Id ? 'selected' : ''}>${f.name}</option>`).join('')}
            </select>
          </label>
          <label>Dummy:
            <select id="pg-p2" style="background:#090c14;color:#fb923c;border:1px solid #475569;padding:3px 6px;border-radius:3px;">
              ${FIGHTERS.map((f) => `<option value="${f.id}" ${f.id === GAME_STATE.p2Id ? 'selected' : ''}>${f.name}</option>`).join('')}
            </select>
          </label>
          <label>Arena:
            <select id="pg-arena" style="background:#090c14;color:#e2e8f0;border:1px solid #475569;padding:3px 6px;border-radius:3px;">
              ${ARENAS.map((a) => `<option value="${a.id}" ${a.id === GAME_STATE.arenaId ? 'selected' : ''}>${a.name}</option>`).join('')}
            </select>
          </label>
          <label>Dummy Behavior:
            <select id="pg-dummy" style="background:#090c14;color:#4ade80;border:1px solid #475569;padding:3px 6px;border-radius:3px;">
              <option value="idle">Idle (Stand)</option>
              <option value="block_high">Block High</option>
              <option value="block_mid">Block Mid</option>
              <option value="block_low">Block Low</option>
              <option value="jump">Jump Loop</option>
              <option value="attack">Counter Jab</option>
            </select>
          </label>
        </div>

        <div style="display:flex;flex-direction:column;gap:5px;">
          <div style="font-weight:900;color:#fde047;">LIVE P1 STAT TUNING (1–10)</div>
          <label>HP (<span id="pg-v-hp">${p1Def.stats.hp}</span>): <input id="pg-hp" type="range" min="1" max="10" value="${p1Def.stats.hp}" /></label>
          <label>STR (<span id="pg-v-str">${p1Def.stats.str}</span>): <input id="pg-str" type="range" min="1" max="10" value="${p1Def.stats.str}" /></label>
          <label>DEX (<span id="pg-v-dex">${p1Def.stats.dex}</span>): <input id="pg-dex" type="range" min="1" max="10" value="${p1Def.stats.dex}" /></label>
          <label>STA (<span id="pg-v-sta">${p1Def.stats.sta}</span>): <input id="pg-sta" type="range" min="1" max="10" value="${p1Def.stats.sta}" /></label>
        </div>

        <div style="display:flex;flex-direction:column;gap:5px;">
          <div style="font-weight:900;color:#f97316;">MECHANICS TUNING (SECTION 5)</div>
          <label>Combo Decay (<span id="pg-v-decay">${LIVE_RULES.comboDecay.toFixed(2)}</span>): <input id="pg-decay" type="range" min="0.50" max="1.00" step="0.05" value="${LIVE_RULES.comboDecay}" /></label>
          <label>Knockdown Hit # (<span id="pg-v-kd">${LIVE_RULES.knockdownHitCount}</span>): <input id="pg-kd" type="range" min="2" max="8" value="${LIVE_RULES.knockdownHitCount}" /></label>
          <label>Guard Break Dizzy (<span id="pg-v-dizzy">${LIVE_RULES.guardBreakDizzyTicks}</span>t): <input id="pg-dizzy" type="range" min="20" max="100" value="${LIVE_RULES.guardBreakDizzyTicks}" /></label>
          <div style="display:flex;gap:6px;margin-top:4px;flex-wrap:wrap;">
            <button id="pg-super" class="nav-btn active" type="button">FILL SUPER</button>
            <button id="pg-reset" class="nav-btn" type="button">RESET DEFAULTS</button>
          </div>
        </div>
      </div>
    `;

    const restart = () => {
      this.game.scene.start('FightScene');
    };

    this.container.querySelector('#pg-p1')!.addEventListener('change', (e) => {
      GAME_STATE.p1Id = (e.target as HTMLSelectElement).value as FighterId;
      restart();
      this.mount();
    });
    this.container.querySelector('#pg-p2')!.addEventListener('change', (e) => {
      GAME_STATE.p2Id = (e.target as HTMLSelectElement).value as FighterId;
      restart();
    });
    this.container.querySelector('#pg-arena')!.addEventListener('change', (e) => {
      GAME_STATE.arenaId = (e.target as HTMLSelectElement).value as ArenaId;
      restart();
    });
    this.container.querySelector('#pg-dummy')!.addEventListener('change', (e) => {
      GAME_STATE.playgroundDummyMode = (e.target as HTMLSelectElement).value as typeof GAME_STATE.playgroundDummyMode;
    });

    const bindStat = (key: 'hp' | 'str' | 'dex' | 'sta') => {
      const inp = this.container.querySelector(`#pg-${key}`) as HTMLInputElement;
      const lbl = this.container.querySelector(`#pg-v-${key}`)!;
      inp.addEventListener('input', () => {
        const val = Number(inp.value);
        lbl.textContent = String(val);
        const f = this.getFightScene()?.fighters?.[0];
        if (f) {
          f.liveStats[key] = val;
          f.applyLiveStats();
        }
      });
    };
    bindStat('hp'); bindStat('str'); bindStat('dex'); bindStat('sta');

    (this.container.querySelector('#pg-decay') as HTMLInputElement).addEventListener('input', (e) => {
      LIVE_RULES.comboDecay = Number((e.target as HTMLInputElement).value);
      this.container.querySelector('#pg-v-decay')!.textContent = LIVE_RULES.comboDecay.toFixed(2);
    });
    (this.container.querySelector('#pg-kd') as HTMLInputElement).addEventListener('input', (e) => {
      LIVE_RULES.knockdownHitCount = Number((e.target as HTMLInputElement).value);
      this.container.querySelector('#pg-v-kd')!.textContent = String(LIVE_RULES.knockdownHitCount);
    });
    (this.container.querySelector('#pg-dizzy') as HTMLInputElement).addEventListener('input', (e) => {
      LIVE_RULES.guardBreakDizzyTicks = Number((e.target as HTMLInputElement).value);
      this.container.querySelector('#pg-v-dizzy')!.textContent = String(LIVE_RULES.guardBreakDizzyTicks);
    });

    this.container.querySelector('#pg-super')!.addEventListener('click', () => {
      const fighters = this.getFightScene()?.fighters;
      if (fighters) {
        fighters[0].superBar = 1.0;
        fighters[1].superBar = 1.0;
      }
    });

    this.container.querySelector('#pg-reset')!.addEventListener('click', () => {
      resetLiveRules();
      restart();
      this.mount();
    });
  }
}
