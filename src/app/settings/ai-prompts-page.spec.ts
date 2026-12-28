/**
 * Which prompts the prompt pages ask the API for. The management page (`/app/settings/ai-prompts`) lists disabled
 * prompts too (`load({ includeDisabled: true })`, nest-server 12.7.0 `GET /ai/prompts?includeDisabled=true`), so their
 * "inaktiv" badge and the "Aktiv" switch take effect; the chat's prompt picker asks without the option and shows only
 * `enabledPrompts()`, also while the shared list holds the disabled ones of the management page.
 *
 * And that the management page deletes a prompt only after the question, naming the prompt: the API cannot bring it back.
 * And that text typed into its form is not lost: not to another prompt, not to a failed save, not to a slow one.
 */
import { signal, type Type } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { LtErrorTranslationService, LtToastService } from '@lenne.tech/ng-base';
import { type LtAiPrompt, LtAiPlaceholdersService, LtAiPromptsService } from '@lenne.tech/ng-base/ai';
import { LtAuthService } from '@lenne.tech/ng-base/auth';
import { type LtConfirmOptions, LtOverlayService } from '@lenne.tech/ng-base/ui';

import { AiPromptPicker } from '../ai/chat/ai-prompt-picker';
import { AiPromptsPage } from './ai-prompts-page';

const ACTIVE = { content: 'Fasse zusammen', enabled: true, id: 'p1', name: 'Zusammenfassung', ownerId: 'u1', scope: 'user' } as unknown as LtAiPrompt;
const DISABLED = { content: 'Alt', enabled: false, id: 'p2', name: 'Abgeschaltet', scope: 'user' } as unknown as LtAiPrompt;

function fakePrompts() {
  return {
    create: vi.fn(),
    enabledPrompts: signal([ACTIVE]),
    error: signal(null),
    load: vi.fn(async () => undefined),
    loading: signal(false),
    prompts: signal([ACTIVE, DISABLED]),
    remove: vi.fn(),
    update: vi.fn(),
  };
}

async function render<T>(component: Type<T>, prompts: ReturnType<typeof fakePrompts>): Promise<ComponentFixture<T>> {
  TestBed.configureTestingModule({
    providers: [
      { provide: LtAiPromptsService, useValue: prompts },
      { provide: LtAiPlaceholdersService, useValue: { error: signal(null), load: vi.fn(async () => undefined), loading: signal(false), placeholders: signal([]) } },
      { provide: LtAuthService, useValue: { isAdmin: signal(false), user: signal({ id: 'u1', roles: [] }) } },
      { provide: LtErrorTranslationService, useValue: { translateError: (message: string) => message } },
      { provide: LtToastService, useValue: { show: vi.fn() } },
    ],
  });
  const fixture = TestBed.createComponent(component);
  await fixture.whenStable();
  return fixture;
}

describe('which prompts the prompt pages load', () => {
  it('the management page asks for the disabled prompts too', async () => {
    const prompts = fakePrompts();
    await render(AiPromptsPage, prompts);
    expect(prompts.load).toHaveBeenCalledWith({ includeDisabled: true });
  });

  it('the chat picker asks without the option and offers only enabled prompts', async () => {
    const prompts = fakePrompts();
    const fixture = await render(AiPromptPicker, prompts);
    expect(prompts.load).toHaveBeenCalledWith();
    const groups = (fixture.componentInstance as unknown as { groups: () => { prompts: LtAiPrompt[] }[] }).groups();
    expect(groups.flatMap((group) => group.prompts).map((prompt) => prompt.id)).toEqual(['p1']);
  });
});

describe('deleting a prompt', () => {
  async function deleteWithAnswer(answer: boolean) {
    const confirm = vi.fn(async (_options: LtConfirmOptions) => answer);
    TestBed.overrideProvider(LtOverlayService, { useValue: { confirm } });
    const prompts = fakePrompts();
    const fixture = await render(AiPromptsPage, prompts);
    (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('button[aria-label="Vorlage „Zusammenfassung“ löschen"]')?.click();
    await fixture.whenStable();
    return { confirm, prompts };
  }

  it('asks first, names the prompt and marks the question as destructive', async () => {
    const { confirm, prompts } = await deleteWithAnswer(false);
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(confirm.mock.calls[0]?.[0]).toMatchObject({ confirmLabel: 'Löschen', destructive: true, title: 'Vorlage löschen?' });
    expect(confirm.mock.calls[0]?.[0].description).toContain('„Zusammenfassung“');
    expect(prompts.remove).not.toHaveBeenCalled();
  });

  it('deletes after the confirmation', async () => {
    const { prompts } = await deleteWithAnswer(true);
    expect(prompts.remove).toHaveBeenCalledExactlyOnceWith('p1');
  });
});

describe('unsaved input in the prompt form', () => {
  type Answer = 'alternative' | 'cancel' | 'confirm';

  async function setup(answer: Answer = 'cancel') {
    const choose = vi.fn(async () => answer);
    TestBed.overrideProvider(LtOverlayService, { useValue: { choose, confirm: vi.fn(async () => true) } });
    const prompts = fakePrompts();
    prompts.prompts.set([ACTIVE, { ...DISABLED, ownerId: 'u1' } as LtAiPrompt]);
    const fixture = await render(AiPromptsPage, prompts);
    const root = fixture.nativeElement as HTMLElement;
    const field = (name: string) => root.querySelector<HTMLInputElement>(`[data-test="prompt-${name}"]`)!;
    const type = (name: string, value: string) => {
      field(name).value = value;
      field(name).dispatchEvent(new Event('input'));
    };
    const click = async (selector: string) => {
      root.querySelector<HTMLButtonElement>(selector)!.click();
      await fixture.whenStable();
    };
    const edit = (name: string) => click(`button[aria-label="Vorlage „${name}“ bearbeiten"]`);
    return { choose, click, edit, field, fixture, prompts, type };
  }

  it('does not ask while nothing was typed, also after loading a prompt', async () => {
    const { choose, edit, field } = await setup();
    await edit('Zusammenfassung');
    await edit('Abgeschaltet');
    expect(choose).not.toHaveBeenCalled();
    expect(field('name').value).toBe('Abgeschaltet');
  });

  it('"stay" keeps the input, "discard" loads the other prompt', async () => {
    const { choose, edit, field, prompts, type } = await setup('cancel');
    type('content', 'Neuer Text');
    await edit('Zusammenfassung');
    expect(field('content').value).toBe('Neuer Text');

    choose.mockResolvedValue('alternative');
    await edit('Zusammenfassung');
    expect(field('content').value).toBe('Fasse zusammen');
    expect(prompts.create).not.toHaveBeenCalled();
  });

  it('"save" on the prompt being edited shows the saved text, not the one from before', async () => {
    const { edit, field, prompts, type } = await setup('confirm');
    prompts.update.mockImplementation(async (id: string, input: Partial<LtAiPrompt>) => {
      prompts.prompts.update((list) => list.map((prompt) => (prompt.id === id ? { ...prompt, ...input } : prompt)));
    });
    await edit('Zusammenfassung');
    type('content', 'Fasse kurz zusammen');
    await edit('Zusammenfassung');
    expect(prompts.update).toHaveBeenCalledExactlyOnceWith('p1', expect.objectContaining({ content: 'Fasse kurz zusammen' }));
    expect(field('content').value).toBe('Fasse kurz zusammen');
  });

  it.each([
    ['the server refuses', 'Name'],
    ['the name is missing', ''],
  ])('"save" keeps the input when %s', async (_reason, name) => {
    const { edit, field, prompts, type } = await setup('confirm');
    prompts.create.mockRejectedValue(new Error('refused'));
    type('name', name);
    type('content', 'Neuer Text');
    await edit('Zusammenfassung');
    expect(field('content').value).toBe('Neuer Text');
    expect(prompts.create).toHaveBeenCalledTimes(name ? 1 : 0);
  });

  it('keeps what is typed while the request runs, and saves it to the same prompt', async () => {
    const { choose, click, edit, field, fixture, prompts, type } = await setup('cancel');
    let answer: (prompt: LtAiPrompt) => void = () => undefined;
    prompts.create.mockReturnValue(new Promise<LtAiPrompt>((resolve) => (answer = resolve)));
    type('name', 'Neu');
    type('content', 'Eins');
    await click('[data-test="prompt-save"]');
    type('content', 'Eins und zwei');
    answer({ ...ACTIVE, id: 'p3' });
    await fixture.whenStable();
    expect(field('content').value).toBe('Eins und zwei');

    await edit('Zusammenfassung');
    expect(choose).toHaveBeenCalledTimes(1);
    await click('[data-test="prompt-save"]');
    expect(prompts.create).toHaveBeenCalledTimes(1);
    expect(prompts.update).toHaveBeenCalledExactlyOnceWith('p3', expect.objectContaining({ content: 'Eins und zwei' }));
  });

  it('"save" while a save is running waits for it instead of creating a second prompt', async () => {
    const { click, edit, field, fixture, prompts, type } = await setup('confirm');
    let answer: (prompt: LtAiPrompt) => void = () => undefined;
    prompts.create.mockReturnValue(new Promise<LtAiPrompt>((resolve) => (answer = resolve)));
    type('name', 'Neu');
    type('content', 'Eins');
    await click('[data-test="prompt-save"]');
    await edit('Zusammenfassung');
    answer({ ...ACTIVE, id: 'p3' });
    await vi.waitFor(async () => {
      await fixture.whenStable();
      expect(field('name').value).toBe('Zusammenfassung');
    });
    expect(prompts.create).toHaveBeenCalledTimes(1);
  });
});
