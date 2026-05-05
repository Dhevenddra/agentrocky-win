import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { SpriteController } from './SpriteController';
import './sprite.css';

const root = document.getElementById('root');
if (!root) {
  throw new Error('Sprite root element missing');
}

createRoot(root).render(
  <StrictMode>
    <SpriteController />
  </StrictMode>,
);
