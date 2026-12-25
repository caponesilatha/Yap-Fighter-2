import Phaser from 'phaser';
import { SCREEN_H, SCREEN_W } from './data/rules';
import { AUDIO } from './engine/SynthAudio';
import { ArenaSelectScene } from './scenes/ArenaSelectScene';
import { BootScene } from './scenes/BootScene';
import { FightScene } from './scenes/FightScene';
import { GAME_STATE } from './scenes/GameState';
import { IntroScene } from './scenes/IntroScene';
import { SelectScene } from './scenes/SelectScene';
import { VersusScene } from './scenes/VersusScene';
import { WinnerScene } from './scenes/WinnerScene';
import { CharacterGym } from './tools/CharacterGym';
import { PlaygroundPanel } from './tools/Playground';

const gameMount = document.getElementById('game-mount')!;
const toolMount = document.getElementById('tool-mount')!;

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: gameMount,
  width: SCREEN_W,
  height: SCREEN_H,
  backgroundColor: '#090c14',
  pixelArt: true,
  antialias: false,
  roundPixels: true,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  scene: [
    BootScene,
    IntroScene,
    SelectScene,
    ArenaSelectScene,
    VersusScene,
    FightScene,
    WinnerScene,
  ],
};

const game = new Phaser.Game(config);
const gym = new CharacterGym(toolMount, game);
const playground = new PlaygroundPanel(toolMount, game);

const tabGame = document.getElementById('tab-game')!;
const tabGym = document.getElementById('tab-gym')!;
const tabPlayground = document.getElementById('tab-playground')!;
const btnHitboxes = document.getElementById('btn-hitboxes')!;
const btnMute = document.getElementById('btn-mute')!;

function setActiveTab(mode: 'game' | 'gym' | 'playground'): void {
  tabGame.classList.toggle('active', mode === 'game');
  tabGym.classList.toggle('active', mode === 'gym');
  tabPlayground.classList.toggle('active', mode === 'playground');

  gym.unmount();

  if (mode === 'gym') {
    gameMount.style.display = 'none';
    toolMount.style.display = 'block';
    AUDIO.playBgm('none');
    gym.mount();
  } else if (mode === 'playground') {
    gameMount.style.display = 'block';
    toolMount.style.display = 'block';
    GAME_STATE.isPlayground = true;
    GAME_STATE.showHitboxes = true;
    btnHitboxes.textContent = 'HITBOXES: ON';
    game.scene.getScenes(true).forEach((s) => s.scene.stop());
    game.scene.start('FightScene');
    playground.mount();
  } else {
    gameMount.style.display = 'block';
    toolMount.style.display = 'none';
    GAME_STATE.isPlayground = false;
    game.scene.getScenes(true).forEach((s) => s.scene.stop());
    game.scene.start('IntroScene');
  }
}

tabGame.addEventListener('click', () => {
  AUDIO.unlock();
  setActiveTab('game');
});
tabGym.addEventListener('click', () => {
  AUDIO.unlock();
  setActiveTab('gym');
});
tabPlayground.addEventListener('click', () => {
  AUDIO.unlock();
  setActiveTab('playground');
});

btnHitboxes.addEventListener('click', () => {
  GAME_STATE.showHitboxes = !GAME_STATE.showHitboxes;
  btnHitboxes.textContent = `HITBOXES: ${GAME_STATE.showHitboxes ? 'ON' : 'OFF'}`;
});

btnMute.addEventListener('click', () => {
  AUDIO.setMuted(!AUDIO.muted);
  btnMute.textContent = `AUDIO: ${AUDIO.muted ? 'OFF' : 'ON'}`;
});

// Expose debug handle for automated verification
(window as unknown as { __YAP_GAME__: Phaser.Game; __YAP_STATE__: typeof GAME_STATE }).__YAP_GAME__ = game;
(window as unknown as { __YAP_GAME__: Phaser.Game; __YAP_STATE__: typeof GAME_STATE }).__YAP_STATE__ = GAME_STATE;
