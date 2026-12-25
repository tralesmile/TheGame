import '@fontsource/lilita-one/latin-400.css'; import '@fontsource/alegreya-sans/latin-500.css'; import '@fontsource/alegreya-sans/latin-500-italic.css'; import './ui/style.css';
import { Game } from './ui/game.js';
const g = (window.game = new Game()); g.boot().catch(e => { console.error(e); const p = document.querySelector('#boot p'); p.textContent = 'The hearth would not light. Please restart the game. ' + (e?.message || ''); });
