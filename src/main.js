import './ui/styles.css';
import { GameEngine } from './core/GameEngine.js';

window.addEventListener('load', () => {
  new GameEngine();
});
