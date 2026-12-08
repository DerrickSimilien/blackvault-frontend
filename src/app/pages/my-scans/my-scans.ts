import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { DatePipe, UpperCasePipe } from '@angular/common';
import { AuthService } from '../../core/auth.service';
import { ScanService } from '../../core/scan.service';
import { ToastService } from '../../core/toast.service';
import { NotificationService } from '../../core/notification.service';
import { NotificationsComponent } from '../../shared/notifications/notifications.component';
import { HomeButtonComponent } from '../../shared/home-button/home-button.component';
import { ThemeToggleComponent } from '../../shared/theme-toggle/theme-toggle.component';
import { MobileNavComponent } from '../../shared/mobile-nav/mobile-nav.component';
import { ScanReport } from '../results/results';

type RiskFilter = 'all' | 'critical' | 'high' | 'medium' | 'low' | 'clean';
type SortOption = 'newest' | 'oldest' | 'highest' | 'lowest';

@Component({
  selector: 'app-my-scans',
  standalone: true,
  imports: [RouterLink, DatePipe, UpperCasePipe, NotificationsComponent, ThemeToggleComponent, HomeButtonComponent, MobileNavComponent],
  templateUrl: './my-scans.html',
  styleUrl: './my-scans.scss',
})
export class MyScans implements OnInit {
  private auth = inject(AuthService);
  private scanService = inject(ScanService);
  private toast = inject(ToastService);
  private router = inject(Router);
  notifService = inject(NotificationService);

  currentUser = this.auth.currentUser;
  isLoading = signal(true);
  scans = signal<ScanReport[]>([]);
  deletingId = signal<string | null>(null);
  isBulkDeleting = signal(false);

  searchQuery = signal('');
  activeRiskFilter = signal<RiskFilter>('all');
  activeSort = signal<SortOption>('newest');

  selectionMode = signal(false);
  selectedIds = signal<Set<string>>(new Set());

  showDeleteModal = signal(false);
  pendingDeleteScan = signal<ScanReport | null>(null);
  showBulkDeleteModal = signal(false);

  canCompare = computed(() => this.selectedIds().size === 2);
  canBulkDelete = computed(() => this.selectedIds().size > 0);
  allFilteredSelected = computed(() => {
    const filtered = this.filteredScans();
    if (filtered.length === 0) return false;
    return filtered.every(s => this.selectedIds().has(s.scanId));
  });

  readonly skeletonItems = [1, 2, 3, 4, 5, 6];

  readonly riskFilters: { label: string; value: RiskFilter; color: string }[] = [
    { label: 'All',      value: 'all',      color: 'var(--text-3)' },
    { label: 'Critical', value: 'critical', color: 'var(--risk-critical)' },
    { label: 'High',     value: 'high',     color: 'var(--risk-high)' },
    { label: 'Medium',   value: 'medium',   color: 'var(--risk-medium)' },
    { label: 'Low',      value: 'low',      color: 'var(--risk-low)' },
    { label: 'Clean',    value: 'clean',    color: 'var(--risk-clean)' },
  ];

  readonly sortOptions: { label: string; value: SortOption }[] = [
    { label: 'Newest First',  value: 'newest'  },
    { label: 'Oldest First',  value: 'oldest'  },
    { label: 'Highest Risk',  value: 'highest' },
    { label: 'Lowest Risk',   value: 'lowest'  },
  ];

  filteredScans = computed(() => {
    let result = this.scans();

    const query = this.searchQuery().toLowerCase().trim();
    if (query) {
      result = result.filter(s =>
        s.fileName.toLowerCase().includes(query) ||
        s.riskLevel.toLowerCase().includes(query) ||
        s.summary.toLowerCase().includes(query)
      );
    }

    const risk = this.activeRiskFilter();
    if (risk !== 'all') {
      result = result.filter(s => s.riskLevel === risk);
    }

    const sort = this.activeSort();
    result = [...result].sort((a, b) => {
      if (sort === 'newest') return new Date(b.scannedAt).getTime() - new Date(a.scannedAt).getTime();
      if (sort === 'oldest') return new Date(a.scannedAt).getTime() - new Date(b.scannedAt).getTime();
      if (sort === 'highest') return b.riskScore - a.riskScore;
      if (sort === 'lowest') return a.riskScore - b.riskScore;
      return 0;
    });

    return result;
  });

  hasActiveFilters = computed(() =>
    this.searchQuery().trim() !== '' ||
    this.activeRiskFilter() !== 'all' ||
    this.activeSort() !== 'newest'
  );

  async ngOnInit(): Promise<void> {
    try {
      const scans = await this.scanService.getUserScans();
      this.scans.set(scans);
    } catch (err) {
      console.error('Failed to load scans:', err);
      this.toast.error('Failed to load scans. Please refresh.');
    } finally {
      this.isLoading.set(false);
    }
    await this.notifService.load();
  }

  onSearchInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.searchQuery.set(input.value);
  }

  setRiskFilter(filter: RiskFilter): void { this.activeRiskFilter.set(filter); }
  setSort(sort: SortOption): void { this.activeSort.set(sort); }

  clearFilters(): void {
    this.searchQuery.set('');
    this.activeRiskFilter.set('all');
    this.activeSort.set('newest');
  }

  enterSelectionMode(): void {
    this.selectionMode.set(true);
    this.selectedIds.set(new Set());
  }

  exitSelectionMode(): void {
    this.selectionMode.set(false);
    this.selectedIds.set(new Set());
  }

  toggleSelect(event: MouseEvent, scanId: string): void {
    event.stopPropagation();
    event.preventDefault();
    const current = new Set(this.selectedIds());
    if (current.has(scanId)) { current.delete(scanId); } else { current.add(scanId); }
    this.selectedIds.set(current);
  }

  isSelected(scanId: string): boolean { return this.selectedIds().has(scanId); }

  toggleSelectAll(): void {
    const filtered = this.filteredScans();
    if (this.allFilteredSelected()) {
      this.selectedIds.set(new Set());
    } else {
      this.selectedIds.set(new Set(filtered.map(s => s.scanId)));
    }
  }

  goToCompare(): void {
    const ids = [...this.selectedIds()];
    if (ids.length !== 2) return;
    this.router.navigate(['/compare'], { queryParams: { a: ids[0], b: ids[1] } });
  }

  openBulkDeleteModal(): void {
    if (this.selectedIds().size === 0) return;
    this.showBulkDeleteModal.set(true);
  }

  cancelBulkDelete(): void { this.showBulkDeleteModal.set(false); }

  async confirmBulkDelete(): Promise<void> {
    const ids = [...this.selectedIds()];
    if (ids.length === 0) return;

    this.showBulkDeleteModal.set(false);
    this.isBulkDeleting.set(true);

    let successCount = 0;
    let failCount = 0;

    for (const scanId of ids) {
      try {
        await this.scanService.deleteScan(scanId);
        this.scans.update(scans => scans.filter(s => s.scanId !== scanId));
        successCount++;
      } catch { failCount++; }
    }

    this.selectedIds.set(new Set());
    this.isBulkDeleting.set(false);
    this.selectionMode.set(false);

    if (failCount === 0) {
      this.toast.success(`${successCount} scan${successCount !== 1 ? 's' : ''} deleted successfully.`);
    } else {
      this.toast.error(`${successCount} deleted, ${failCount} failed.`);
    }

    await this.notifService.load();
  }

  openDeleteModal(event: MouseEvent, scan: ScanReport): void {
    event.stopPropagation();
    event.preventDefault();
    if (this.deletingId()) return;
    this.pendingDeleteScan.set(scan);
    this.showDeleteModal.set(true);
  }

  cancelDelete(): void {
    this.showDeleteModal.set(false);
    this.pendingDeleteScan.set(null);
  }

  async confirmDelete(): Promise<void> {
    const scan = this.pendingDeleteScan();
    if (!scan) return;

    this.showDeleteModal.set(false);
    this.deletingId.set(scan.scanId);

    try {
      await this.scanService.deleteScan(scan.scanId);
      this.scans.update(scans => scans.filter(s => s.scanId !== scan.scanId));
      const current = new Set(this.selectedIds());
      current.delete(scan.scanId);
      this.selectedIds.set(current);
      this.toast.success('Scan deleted successfully.');
      await this.notifService.load();
    } catch (err) {
      console.error('Failed to delete scan:', err);
      this.toast.error('Failed to delete scan. Please try again.');
    } finally {
      this.deletingId.set(null);
      this.pendingDeleteScan.set(null);
    }
  }

  // Colours come from CSS variables so they stay readable in BOTH day and night mode
  // (see the :host block at the top of my-scans.scss).
  private riskVar(level: string): string {
    return ['critical', 'high', 'medium', 'low', 'clean'].includes(level)
      ? `var(--risk-${level})`
      : 'var(--text)';
  }

  getRiskColor(level: string): string {
    return this.riskVar(level);
  }

  getRiskBg(level: string): string {
    return `color-mix(in srgb, ${this.riskVar(level)} 12%, transparent)`;
  }

  getRiskBorder(level: string): string {
    return `color-mix(in srgb, ${this.riskVar(level)} 40%, transparent)`;
  }

  async logout(): Promise<void> {
    await this.auth.logout();
  }
}