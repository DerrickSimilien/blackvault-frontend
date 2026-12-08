import { Component, inject, OnInit, HostListener, ElementRef } from '@angular/core';
import { Router } from '@angular/router';
import { NotificationService } from '../../core/notification.service';

@Component({
  selector: 'app-notifications',
  standalone: true,
  imports: [],
  templateUrl: './notifications.component.html',
  styleUrl: './notifications.component.scss',
})
export class NotificationsComponent implements OnInit {
  notifService = inject(NotificationService);
  private elRef = inject(ElementRef);
  private router = inject(Router);

  async ngOnInit(): Promise<void> {
    await this.notifService.load();
  }

  // Opens/closes the panel. The panel is shown in the browser's top layer
  // (popover) so no parent element can clip it, then pinned inside the screen.
  onToggle(): void {
    const opening = !this.notifService.isOpen();
    this.notifService.toggle();
    if (opening) {
      // wait for Angular to render the panel, then show + position it
      requestAnimationFrame(() => this.showPanel());
    }
  }

  // X button inside the panel
  onClose(event: Event): void {
    event.stopPropagation();
    this.notifService.close();
  }

  // Escape key also closes the panel
  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.notifService.isOpen()) this.notifService.close();
  }

  @HostListener('window:resize')
  @HostListener('window:orientationchange')
  onResize(): void {
    if (this.notifService.isOpen()) this.showPanel();
  }

  private showPanel(): void {
    const host = this.elRef.nativeElement as HTMLElement;
    const panel = host.querySelector('.notif-panel') as HTMLElement | null;
    const bell = host.querySelector('.notif-bell') as HTMLElement | null;
    if (!panel || !bell) return;

    // Put the panel in the top layer so it can never be clipped by a parent.
    const anyPanel = panel as HTMLElement & { showPopover?: () => void };
    try {
      if (typeof anyPanel.showPopover === 'function' && !panel.matches(':popover-open')) {
        anyPanel.showPopover();
      }
    } catch { /* older browsers: falls back to fixed positioning */ }

    const vw = document.documentElement.clientWidth || window.innerWidth;
    const vh = window.innerHeight;

    // Visible page area = screen, narrowed to the page body if it is narrower
    // (e.g. device-emulation frames).
    const body = document.body.getBoundingClientRect();
    const boundLeft = Math.max(0, body.left);
    const boundRight = Math.min(vw, body.right);

    const bellRect = bell.getBoundingClientRect();
    const compact = vw <= 1100;
    // 18px on phones/tablets lines the panel up with the page's content edge
    const margin = compact ? 18 : 12;
    const maxWidth = compact ? 420 : 340;
    const width = Math.max(240, Math.min(boundRight - boundLeft - margin * 2, maxWidth));

    // Right edge: on phones/tablets hug the right side; on desktop line up with the bell
    const rightEdge = compact
      ? boundRight - margin
      : Math.min(bellRect.right, boundRight - margin);
    // never let the left edge cross the left boundary
    const clampedRightEdge = Math.max(rightEdge, boundLeft + margin + width);

    const top = Math.round(bellRect.bottom + 10);

    host.style.setProperty('--notif-width', `${width}px`);
    host.style.setProperty('--notif-right', `${Math.round(vw - clampedRightEdge)}px`);
    host.style.setProperty('--notif-top', `${top}px`);
    host.style.setProperty('--notif-max-h', `${Math.max(200, vh - top - margin)}px`);

    panel.classList.add('is-ready');
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (!this.elRef.nativeElement.contains(event.target)) {
      this.notifService.close();
    }
  }

  async onMarkAllRead(): Promise<void> {
    await this.notifService.markAllRead();
  }

  async onClearAll(): Promise<void> {
    await this.notifService.clearAll();
  }

  async onNotificationClick(n: { id: string; scanId?: string; type: string }): Promise<void> {
    await this.notifService.markRead(n.id);
    this.notifService.close();
    if (n.scanId && n.type !== 'scan_deleted') {
      this.router.navigate(['/results', n.scanId]);
    }
  }
}