import { Injectable, signal, inject } from '@angular/core';
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  GoogleAuthProvider,
  signOut,
  onAuthStateChanged,
  sendPasswordResetEmail,
  setPersistence,
  browserSessionPersistence,
  type User
} from 'firebase/auth';
import { firebaseAuth } from './firebase.config';
import { Router } from '@angular/router';

/**
 * Full-page Google sign-in on phones/tablets (a redirect) only works when the
 * site and Firebase's sign-in helper share a domain, so it cannot work on
 * localhost. Leave this false while developing; turn it on once the site is
 * deployed on the same domain as authDomain (e.g. Firebase Hosting).
 */
const GOOGLE_REDIRECT_ON_MOBILE = false;

@Injectable({ providedIn: 'root' })
export class AuthService {
  private router = inject(Router);

  currentUser = signal<User | null>(null);
  isLoading = signal(false);
  errorMessage = signal('');

  private persistenceReady: Promise<void>;

  constructor() {
    // Session-only persistence: the user stays signed in while the
    // browser/app session is open, but a fresh launch (new session)
    // always lands back on sign-in/create-account.
    this.persistenceReady = setPersistence(firebaseAuth, browserSessionPersistence);

    onAuthStateChanged(firebaseAuth, (user) => {
      this.currentUser.set(user);
    });

    // Coming back from Google's full-page sign-in (phones/tablets): finish the
    // sign-in and send the user on. Resolves to null on any normal page load.
    this.persistenceReady
      .then(() => getRedirectResult(firebaseAuth))
      .then((result) => {
        if (result?.user) this.router.navigateByUrl(this.takeReturnUrl());
      })
      .catch((err: unknown) => {
        this.errorMessage.set(this.parseError((err as { code?: string })?.code ?? ''));
      })
      .finally(() => this.isLoading.set(false));
  }

  /**
   * Phones and tablets use Google's full-page sign-in (a redirect) so the
   * user actually sees it. Desktop keeps the quick popup window.
   */
  private prefersRedirect(): boolean {
    if (!GOOGLE_REDIRECT_ON_MOBILE) return false;
    try {
      return window.matchMedia('(max-width: 1024px)').matches
          || window.matchMedia('(pointer: coarse)').matches;
    } catch { return false; }
  }

  async loginWithEmail(email: string, password: string): Promise<void> {
    this.isLoading.set(true);
    this.errorMessage.set('');
    try {
      await this.persistenceReady;
      await signInWithEmailAndPassword(firebaseAuth, email, password);
      this.router.navigateByUrl(this.takeReturnUrl());
    } catch (err: unknown) {
      this.errorMessage.set(this.parseError((err as { code: string }).code));
    } finally {
      this.isLoading.set(false);
    }
  }

  async signupWithEmail(email: string, password: string): Promise<void> {
    this.isLoading.set(true);
    this.errorMessage.set('');
    try {
      await this.persistenceReady;
      await createUserWithEmailAndPassword(firebaseAuth, email, password);
      this.router.navigateByUrl(this.takeReturnUrl());
    } catch (err: unknown) {
      this.errorMessage.set(this.parseError((err as { code: string }).code));
    } finally {
      this.isLoading.set(false);
    }
  }

  /**
   * Firebase edits the signed-in user object IN PLACE (e.g. after a name change), so the
   * signal still holds the same object and nothing on screen updates. Setting it to null and
   * straight back makes every screen read the new values.
   */
  refreshCurrentUser(): void {
    const user = firebaseAuth.currentUser;
    this.currentUser.set(null);
    this.currentUser.set(user);
  }

  async loginWithGoogle(): Promise<void> {
    this.isLoading.set(true);
    this.errorMessage.set('');
    try {
      await this.persistenceReady;
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });

      if (this.prefersRedirect()) {
        // The browser leaves this page for Google and comes back signed in.
        // Keep the loading state on while it navigates away.
        await signInWithRedirect(firebaseAuth, provider);
        return;
      }

      try {
        await signInWithPopup(firebaseAuth, provider);
      } catch (err: unknown) {
        // Popup blocked by the browser: fall back to the full-page sign-in.
        if ((err as { code?: string })?.code === 'auth/popup-blocked') {
          await signInWithRedirect(firebaseAuth, provider);
          return;
        }
        throw err;
      }
      this.router.navigateByUrl(this.takeReturnUrl());
    } catch (err: unknown) {
      this.errorMessage.set(this.parseError((err as { code: string }).code));
    }
    this.isLoading.set(false);
  }

  async resetPassword(email: string): Promise<void> {
    this.isLoading.set(true);
    this.errorMessage.set('');
    try {
      await sendPasswordResetEmail(firebaseAuth, email);
    } catch (err: unknown) {
      this.errorMessage.set(this.parseError((err as { code: string }).code));
    } finally {
      this.isLoading.set(false);
    }
  }

  /**
   * Remember where to send the user once they have signed in (e.g. '/subscribe'
   * from the "scan limit reached" modal). Only same-site paths are accepted.
   */
  setReturnUrl(url: string): void {
    try { sessionStorage.setItem('bv.afterLogin', url); } catch { /* storage unavailable */ }
  }

  /** Where to go after sign-in: the remembered page, or the dashboard. */
  private takeReturnUrl(): string {
    try {
      const url = sessionStorage.getItem('bv.afterLogin');
      sessionStorage.removeItem('bv.afterLogin');
      if (url && url.startsWith('/') && !url.startsWith('//')) return url;
    } catch { /* storage unavailable */ }
    return '/dashboard';
  }

  async logout(): Promise<void> {
    try { sessionStorage.removeItem('bv.afterLogin'); } catch { /* ignore */ }
    await signOut(firebaseAuth);
    this.router.navigateByUrl('/home');
  }

  private parseError(code: string): string {
    switch (code) {
      case 'auth/invalid-email': return 'Invalid email address.';
      case 'auth/user-not-found': return 'No account found with this email.';
      case 'auth/wrong-password': return 'Incorrect password.';
      case 'auth/email-already-in-use': return 'An account with this email already exists.';
      case 'auth/weak-password': return 'Password must be at least 6 characters.';
      case 'auth/too-many-requests': return 'Too many attempts. Please try again later.';
      case 'auth/popup-closed-by-user':
      case 'auth/cancelled-popup-request': return 'Google sign-in was cancelled.';
      case 'auth/popup-blocked': return 'Your browser blocked the Google sign-in window. Allow pop-ups and try again.';
      default: return 'Something went wrong. Please try again.';
    }
  }
}