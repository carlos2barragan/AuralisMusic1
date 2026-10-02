import { Component, Input } from '@angular/core';

/** Rana mascota de Auralis. `sleeping` la muestra dormida (estados vacíos). */
@Component({
  selector: 'app-frog',
  standalone: true,
  template: `
    <svg viewBox="0 0 160 124" role="img" [attr.aria-label]="sleeping ? 'Rana dormida sobre un nenúfar' : 'Rana con audífonos sobre un nenúfar'" [class.sleeping]="sleeping">
      <ellipse cx="80" cy="110" rx="64" ry="11" fill="#14825A"/>
      <ellipse cx="80" cy="107" rx="60" ry="10" fill="#1FB87A"/>
      <ellipse cx="80" cy="105" rx="48" ry="6" fill="#34D399" opacity="0.55"/>
      <ellipse cx="80" cy="92" rx="27" ry="17" fill="#3BCB75"/>
      <ellipse cx="57" cy="104" rx="11" ry="5" fill="#4ADE80"/>
      <ellipse cx="103" cy="104" rx="11" ry="5" fill="#4ADE80"/>
      <g class="head">
        <ellipse cx="80" cy="68" rx="35" ry="25" fill="#4ADE80"/>
        <circle cx="60" cy="48" r="13" fill="#4ADE80"/>
        <circle cx="100" cy="48" r="13" fill="#4ADE80"/>
        @if (sleeping) {
          <path d="M52 50 Q60 56 68 50" stroke="#15803D" stroke-width="3.5" fill="none" stroke-linecap="round"/>
          <path d="M92 50 Q100 56 108 50" stroke="#15803D" stroke-width="3.5" fill="none" stroke-linecap="round"/>
          <path d="M70 74 Q80 78 90 74" stroke="#15803D" stroke-width="3" fill="none" stroke-linecap="round"/>
        } @else {
          <circle cx="60" cy="48" r="9" fill="#fff"/><circle cx="100" cy="48" r="9" fill="#fff"/>
          <circle cx="62" cy="49" r="4.5" fill="#17161F"/><circle cx="98" cy="49" r="4.5" fill="#17161F"/>
          <path d="M66 70 Q80 83 94 70" stroke="#15803D" stroke-width="3" fill="none" stroke-linecap="round"/>
        }
        <circle cx="54" cy="70" r="5" fill="#F9A8D4" opacity="0.7"/>
        <circle cx="106" cy="70" r="5" fill="#F9A8D4" opacity="0.7"/>
        <path d="M43 62 C39 14 121 14 117 62" stroke="#9C8CFF" stroke-width="6" fill="none" stroke-linecap="round"/>
        <rect x="35" y="54" width="14" height="26" rx="7" fill="#9C8CFF"/>
        <rect x="111" y="54" width="14" height="26" rx="7" fill="#9C8CFF"/>
      </g>
      @if (sleeping) {
        <g class="zzz" fill="#A6A3AE" font-family="Space Grotesk, sans-serif" font-weight="700">
          <text x="118" y="34" font-size="14">z</text><text x="130" y="20" font-size="11">z</text><text x="140" y="9" font-size="8">z</text>
        </g>
      }
    </svg>
  `,
  styles: [`
    :host { display: inline-block; width: var(--frog-size, 140px); }
    svg { display: block; width: 100%; height: auto; }
    .sleeping .head { transform-origin: 80px 90px; animation: breathe 3.2s ease-in-out infinite; }
    .zzz text { animation: zzz 3.2s ease-in-out infinite; opacity: 0; }
    .zzz text:nth-child(2) { animation-delay: .5s; } .zzz text:nth-child(3) { animation-delay: 1s; }
    @keyframes breathe { 50% { transform: translateY(2px) scale(1.01); } }
    @keyframes zzz { 0%,100% { opacity: 0; transform: translateY(4px); } 40%,70% { opacity: .9; transform: translateY(-3px); } }
    @media (prefers-reduced-motion: reduce) { .sleeping .head, .zzz text { animation: none; } .zzz text { opacity: .8; } }
  `],
})
export class FrogComponent { @Input() sleeping = false; }
