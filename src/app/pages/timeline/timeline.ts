import { Component, inject, signal, computed, OnInit, OnDestroy } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DatePipe, UpperCasePipe } from '@angular/common';
import { AuthService } from '../../core/auth.service';
import { ScanService } from '../../core/scan.service';
import { NotificationService } from '../../core/notification.service';
import { NotificationsComponent } from '../../shared/notifications/notifications.component';
import { HomeButtonComponent } from '../../shared/home-button/home-button.component';
import { ThemeToggleComponent } from '../../shared/theme-toggle/theme-toggle.component';
import { MobileNavComponent } from '../../shared/mobile-nav/mobile-nav.component';
import { ScanReport, Finding } from '../results/results';

interface MonthGroup {
  label: string;
  scans: ScanReport[];
}

@Component({
  selector: 'app-timeline',
  standalone: true,
  imports: [RouterLink, DatePipe, UpperCasePipe, NotificationsComponent, ThemeToggleComponent, HomeButtonComponent, MobileNavComponent],
  templateUrl: './timeline.html',
  styleUrl: './timeline.scss',
})
export class Timeline implements OnInit, OnDestroy {
  private auth = inject(AuthService);
  private scanService = inject(ScanService);
  notifService = inject(NotificationService);

  currentUser = this.auth.currentUser;
  isLoading = signal(true);
  scans = signal<ScanReport[]>([]);
  activeIndex = signal(0);

  private highlightInterval: ReturnType<typeof setInterval> | null = null;

  monthGroups = computed<MonthGroup[]>(() => {
    const all = this.scans();
    const map = new Map<string, ScanReport[]>();

    for (const scan of all) {
      const date = new Date(scan.scannedAt);
      const label = date.toLocaleDateString('en-US', {
        month: 'long', year: 'numeric'
      });
      if (!map.has(label)) map.set(label, []);
      map.get(label)!.push(scan);
    }

    return [...map.entries()].map(([label, scans]) => ({ label, scans }));
  });

  allScans = computed(() =>
    this.monthGroups().flatMap(g => g.scans)
  );

  async ngOnInit(): Promise<void> {
    try {
      const scans = await this.scanService.getUserScans();
      this.scans.set(scans);
      this.startHighlight();
    } catch (err) {
      console.error('Failed to load scans:', err);
    } finally {
      this.isLoading.set(false);
    }
    await this.notifService.load();
  }

  ngOnDestroy(): void {
    this.stopHighlight();
  }

  private startHighlight(): void {
    this.highlightInterval = setInterval(() => {
      const total = this.allScans().length;
      if (total === 0) return;
      this.activeIndex.update(i => (i + 1) % total);
    }, 2500);
  }

  private stopHighlight(): void {
    if (this.highlightInterval) {
      clearInterval(this.highlightInterval);
      this.highlightInterval = null;
    }
  }

  setActive(index: number): void {
    this.activeIndex.set(index);
    this.stopHighlight();
    setTimeout(() => this.startHighlight(), 5000);
  }

  getGlobalIndex(groupIdx: number, scanIdx: number): number {
    let count = 0;
    for (let i = 0; i < groupIdx; i++) {
      count += this.monthGroups()[i].scans.length;
    }
    return count + scanIdx;
  }

  countBySeverity(findings: Finding[], severity: string): number {
    return findings.filter(f => f.severity === severity).length;
  }

  // Colours come from CSS variables so they stay readable in BOTH day and night mode
  // (see the :host block at the top of timeline.scss).
  private riskVar(level: string): string {
    return ['critical', 'high', 'medium', 'low', 'clean'].includes(level)
      ? `var(--risk-${level})`
      : 'var(--text)';
  }

  getRiskColor(level: string): string {
    return this.riskVar(level);
  }

  getRiskBg(level: string): string {
    return this.getRiskMix(level, 12);
  }

  /** The risk colour at a given strength (percent), blended with transparent. */
  getRiskMix(level: string, percent: number): string {
    return `color-mix(in srgb, ${this.riskVar(level)} ${percent}%, transparent)`;
  }

  getNodeGlow(level: string): string {
    return `0 0 12px ${this.riskVar(level)}, 0 0 24px ${this.getRiskMix(level, 40)}`;
  }

  getRiskIcon(level: string): string {
    const map: Record<string, string> = {
      critical: '🔴', high: '🟠', medium: '🟡',
      low: '🔵', clean: '✅',
    };
    return map[level] ?? '⬡';
  }

  async logout(): Promise<void> {
    await this.auth.logout();
  }
}