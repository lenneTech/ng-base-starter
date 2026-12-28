/**
 * Signing out asks about unsaved input while the session still exists. The guard on the route would ask on the way to
 * the login page: too late, "save" is refused by then.
 */
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter, Router } from '@angular/router';
import { LtAiStatusService } from '@lenne.tech/ng-base/ai';
import { LtAuthService } from '@lenne.tech/ng-base/auth';
import { LtUnsavedChangesRegistry } from '@lenne.tech/ng-base/ui/provide';

import { DefaultLayout } from './default-layout';

async function signOutWithAnswer(answer: boolean) {
  const calls: string[] = [];
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: LtAiStatusService, useValue: { enabled: signal(false), load: vi.fn() } },
      {
        provide: LtAuthService,
        useValue: {
          isAdmin: signal(false),
          isAuthenticated: signal(true),
          signOut: vi.fn(async () => void calls.push('signOut')),
          user: signal({ email: 'user@example.com', id: 'u1' }),
          validateSession: vi.fn(async () => true),
        },
      },
    ],
  });
  vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockImplementation(async (url) => {
    calls.push(String(url));
    return true;
  });
  TestBed.inject(LtUnsavedChangesRegistry).register({
    mayLeave: async () => {
      calls.push('ask');
      return answer;
    },
    route: TestBed.inject(ActivatedRoute),
  });
  const fixture = TestBed.createComponent(DefaultLayout);
  await (fixture.componentInstance as unknown as { signOut(): Promise<void> }).signOut();
  return calls;
}

describe('signing out with unsaved input', () => {
  it('asks before the session ends', async () => {
    expect(await signOutWithAnswer(true)).toEqual(['ask', 'signOut', '/auth/login']);
  });

  it('stays signed in when the user stays', async () => {
    expect(await signOutWithAnswer(false)).toEqual(['ask']);
  });
});
