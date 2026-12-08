import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

/**
 * Round "house" button that takes the user back to the landing page.
 * Night mode: gradient house on a soft purple glow (matches the lock button).
 * Day mode:   solid black house on a clean white pill.
 * Works with mouse, touch and keyboard (it is a real link).
 */
@Component({
  selector: 'app-home-button',
  standalone: true,
  imports: [RouterLink],
  template: `
    <a class="home-btn" routerLink="/home" aria-label="Back to the landing page" title="Back to home">
      <!-- Phosphor "house" icon (MIT) -->
      <svg class="home-btn__icon" viewBox="0 0 256 256" aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id="bvHomeGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#7cf7ff"/>
            <stop offset="50%" stop-color="#b38bff"/>
            <stop offset="100%" stop-color="#ff5bd6"/>
          </linearGradient>
        </defs>
        <path class="home-btn__shape" d="M219.31,108.68l-80-80a16,16,0,0,0-22.62,0l-80,80A15.87,15.87,0,0,0,32,120v96a8,8,0,0,0,8,8h64a8,8,0,0,0,8-8V160h32v56a8,8,0,0,0,8,8h64a8,8,0,0,0,8-8V120A15.87,15.87,0,0,0,219.31,108.68ZM208,208H160V152a8,8,0,0,0-8-8H104a8,8,0,0,0-8,8v56H48V120l80-80,80,80Z"/>
      </svg>
    </a>
  `,
  styles: [`
    .home-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 42px;
      height: 42px;
      border-radius: 50%;
      border: 1px solid rgba(179, 139, 255, 0.3);
      background: rgba(179, 139, 255, 0.07);
      box-shadow: 0 0 14px rgba(179, 139, 255, 0.22);
      cursor: pointer;
      position: relative;
      flex-shrink: 0;
      text-decoration: none;
      touch-action: manipulation;
      -webkit-tap-highlight-color: transparent;
      transition: background 0.25s ease, border-color 0.25s ease, box-shadow 0.25s ease, transform 0.15s ease;
    }
    .home-btn:hover {
      border-color: rgba(179, 139, 255, 0.6);
      background: rgba(179, 139, 255, 0.14);
      box-shadow: 0 0 20px rgba(179, 139, 255, 0.4), 0 0 36px rgba(124, 247, 255, 0.15);
    }
    .home-btn:active { transform: scale(0.94); }
    .home-btn:focus-visible { outline: 2px solid #b38bff; outline-offset: 3px; }

    .home-btn__icon {
      width: 22px;
      height: 22px;
      display: block;
      filter: drop-shadow(0 0 4px rgba(179, 139, 255, 0.6));
    }
    .home-btn__shape { fill: url(#bvHomeGrad); }

    /* Day mode */
    :host-context([data-theme='light']) .home-btn {
      border-color: rgba(15, 23, 42, 0.18);
      background: rgba(255, 255, 255, 0.85);
      box-shadow: 0 1px 2px rgba(15, 23, 42, 0.06), 0 4px 14px rgba(15, 23, 42, 0.08);
    }
    :host-context([data-theme='light']) .home-btn:hover {
      border-color: rgba(15, 23, 42, 0.45);
      background: #ffffff;
      box-shadow: 0 2px 4px rgba(15, 23, 42, 0.1), 0 6px 18px rgba(15, 23, 42, 0.14);
    }
    :host-context([data-theme='light']) .home-btn__icon { filter: none; }
    :host-context([data-theme='light']) .home-btn__shape { fill: #0a0a0f; }
  `],
})
export class HomeButtonComponent {}