/**
 * Renders the real backup-codes dialog of `/app/settings/security` and pins its error texts (Nuxt template:
 * `tests/unit/components/modal-backup-codes.test.ts`).
 *
 * The dialog shows German text for a refused request, never Better Auth's English message. One refusal gets its own
 * text: an account that turned the code by e-mail on (nest-server 12.20.1) without backup codes gets
 * `TWO_FACTOR_NOT_ENABLED` from `generate-backup-codes` although 2FA is on. "Backup-Codes anzeigen" is offered to every
 * user with 2FA, because the page cannot tell the two kinds apart, so the dialog says what it means.
 */
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { LtErrorTranslationService, LtToastService, type LtToastOptions } from '@lenne.tech/ng-base';
import { type LtAuthResponse, LtAuthService } from '@lenne.tech/ng-base/auth';
import { HlmDialogTitle, LT_OVERLAY_DATA, LT_OVERLAY_REF } from '@lenne.tech/ng-base/ui';

import { BackupCodesDialog } from './backup-codes-dialog';

async function settle(fixture: ComponentFixture<unknown>): Promise<void> {
  for (let round = 0; round < 3; round++) {
    await new Promise((resolve) => setTimeout(resolve));
    await fixture.whenStable();
  }
}

async function generateWith(answer: LtAuthResponse<{ backupCodes: string[] }>) {
  const toasts: LtToastOptions[] = [];
  const generateBackupCodes = vi.fn(async () => answer);
  TestBed.configureTestingModule({
    providers: [
      { provide: LtAuthService, useValue: { twoFactor: { generateBackupCodes } } },
      { provide: LtErrorTranslationService, useValue: { translateError: (message: string) => `übersetzt: ${message}` } },
      { provide: LtToastService, useValue: { show: (options: LtToastOptions) => toasts.push(options) } },
      { provide: LT_OVERLAY_DATA, useValue: { initialCodes: [] } },
      { provide: LT_OVERLAY_REF, useValue: { close: vi.fn() } },
    ],
  });
  // The title directive wants the dialog it names (`BrnDialogRef`), which `LtOverlayService.open` provides; the texts
  // pinned here do not depend on it.
  TestBed.overrideComponent(BackupCodesDialog, { remove: { imports: [HlmDialogTitle] } });
  const fixture = TestBed.createComponent(BackupCodesDialog);
  await settle(fixture);
  const root = fixture.nativeElement as HTMLElement;
  const input = root.querySelector<HTMLInputElement>('input#backup-codes-password');
  if (!input) {
    throw new Error('password input missing');
  }
  input.value = 'Passwort123!';
  input.dispatchEvent(new Event('input', { bubbles: true }));
  await settle(fixture);
  root.querySelector<HTMLButtonElement>('button[type="submit"]')?.click();
  await settle(fixture);
  return { generateBackupCodes, text: () => root.textContent ?? '', toasts };
}

describe('BackupCodesDialog: generating new codes', () => {
  it('says that an account on the code by e-mail has no backup codes', async () => {
    const dialog = await generateWith({ data: null, error: { code: 'TWO_FACTOR_NOT_ENABLED', message: "Two factor isn't enabled", status: 400 } });

    expect(dialog.generateBackupCodes).toHaveBeenCalledWith({ password: 'Passwort123!' });
    expect(dialog.toasts).toEqual([{ color: 'error', description: 'Für dein Konto gibt es keine Backup-Codes. Du meldest dich mit dem Code aus der E-Mail an.', title: 'Fehler' }]);
  });

  it('translates a message with an error code', async () => {
    const dialog = await generateWith({ data: null, error: { message: '#LTNS_0002: Invalid password', status: 400 } });

    expect(dialog.toasts.at(-1)?.description).toBe('übersetzt: #LTNS_0002: Invalid password');
  });

  it("shows German text for Better Auth's English message", async () => {
    const dialog = await generateWith({ data: null, error: { code: 'INVALID_PASSWORD', message: 'Invalid password', status: 400 } });

    expect(dialog.toasts).toEqual([{ color: 'error', description: 'Backup-Codes konnten nicht generiert werden', title: 'Fehler' }]);
  });

  it('shows the new codes', async () => {
    const dialog = await generateWith({ data: { backupCodes: ['abcde-12345', 'fghij-67890'] }, error: null });

    expect(dialog.text()).toContain('abcde-12345');
    expect(dialog.toasts).toEqual([]);
  });
});
