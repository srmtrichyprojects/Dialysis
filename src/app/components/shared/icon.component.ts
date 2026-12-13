import { Component, input } from '@angular/core';

const ICON_PATHS: Record<string, string> = {
  grid: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  heart: 'm2 12 4 0 3-7 5 14 3-7h5',
  machine: 'M5 3h14v18H5z M8 6h8v6H8z M9 16h.01 M15 16h.01',
  users: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M17 4a4 4 0 0 1 0 8 M22 21v-2a4 4 0 0 0-3-3.9',
  calendar: 'M8 2v4 M16 2v4 M3 10h18 M5 4h14a2 2 0 0 1 2 2v14H3V6a2 2 0 0 1 2-2Z',
  chart: 'M3 3v18h18 M7 16v-5 M12 16V7 M17 16v-9',
  shield: 'M12 3 3 7v6c0 5 9 9 9 9s9-4 9-9V7l-9-4Z m-4 9 3 3 5-6',
  log: 'M6 3h12v18H6z M9 7h6 M9 11h6 M9 15h4',
  settings: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8 M12 2v3 M12 19v3 M2 12h3 M19 12h3 M5 5l2 2 M17 17l2 2',
  arrow: 'M5 12h14 m-5-5 5 5-5 5',
  chevron: 'm14 6-6 6 6 6',
  clock: 'M12 8v5l3 2 M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0',
  check: 'm5 12 4 4L19 6',
  edit: 'M12 20h9 M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4Z',
  upload: 'M12 16V3 m-5 5 5-5 5 5 M4 16v5h16v-5',
  download: 'M12 3v13 m-5-5 5 5 5-5 M4 16v5h16v-5',
  close: 'm6 6 12 12 M6 18 18 6',
  menu: 'M3 6h18 M3 12h18 M3 18h18',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7Z M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  logout: 'M9 4H3v16h6 M10 12h11 m-4-4 4 4-4 4',
  lock: 'M6 10h12v11H6z M8 10V7a4 4 0 0 1 8 0v3',
  play: 'm8 5 11 7-11 7z',
  stop: 'M7 7h10v10H7z',
  call: 'M4 12h3l4-4v8l-4-4H4z M15 9a4 4 0 0 1 0 6 M18 6a8 8 0 0 1 0 12',
  search: 'M21 21l-5-5 M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0',
  plus: 'M12 5v14 M5 12h14',
  minus: 'M5 12h14',
  camera: 'M3 7h4l2-3h6l2 3h4v14H3z M16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
  bell: 'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9 M10 21h4',
  more: 'M5 12h.01 M12 12h.01 M19 12h.01',
  messages: 'M21 11a7 7 0 0 1-7 7H8l-5 3v-6a7 7 0 0 1 0-10 10 10 0 0 1 14 0 7 7 0 0 1 4 6Z M7 9h10 M7 13h6',
  mail: 'M3 5h18v14H3z m0 1 9 7 9-7',
  inbox: 'M4 4h16l2 10v6H2v-6L4 4Z M2 14h6l2 3h4l2-3h6 M8 8h8',
  flag: 'M4 22V4 M4 4c4-1 5 1 9 0s5-1 7 0v10c-2-1-3 0-7 0s-5-1-9 0',
};

@Component({
  selector: 'app-icon',
  standalone: true,
  template: `
    <svg
      [class]="'h-5 w-5 shrink-0 ' + className()"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.7"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path [attr.d]="path()" />
    </svg>
  `,
})
export class IconComponent {
  readonly name = input.required<string>();
  readonly className = input<string>('');
  path = () => ICON_PATHS[this.name()] || ICON_PATHS['grid'];
}
