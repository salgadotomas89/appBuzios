// DemoApp: «Reiniciar demo» con confirmación, recálculo del día al volver a primer plano, «Ver meus pedidos» hacia
// la pestaña Pedidos y botón atrás de Android (subpantalla → paso anterior; otra pestaña → Início).
import React from 'react';
import { Alert, AppState, BackHandler, Text } from 'react-native';
import ReactTestRenderer, { type ReactTestRenderer as Renderer } from 'react-test-renderer';
import { DemoApp } from '../src/demo/DemoApp';
import { demoStore } from '../src/demo/store';

jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);

type Listener = () => boolean | null | undefined;
let backListeners: Listener[] = [];
let appStateListeners: ((state: string) => void)[] = [];

beforeEach(() => {
  demoStore.reset();
  backListeners = [];
  appStateListeners = [];
  jest.spyOn(BackHandler, 'addEventListener').mockImplementation(((_: string, listener: Listener) => {
    backListeners.push(listener);
    return {
      remove: () => {
        backListeners = backListeners.filter(l => l !== listener);
      },
    };
  }) as never);
  (AppState.addEventListener as jest.Mock).mockImplementation((_: string, listener: (state: string) => void) => {
    appStateListeners.push(listener);
    return { remove: jest.fn() };
  });
});
afterEach(() => jest.restoreAllMocks());

function flatten(children: unknown): string {
  if (children == null || typeof children === 'boolean') return '';
  if (Array.isArray(children)) return children.map(flatten).join('');
  if (typeof children === 'object' && 'props' in (children as object)) return flatten((children as { props: { children: unknown } }).props.children);
  return String(children);
}
const allText = (r: Renderer) => r.root.findAllByType(Text).map(n => flatten(n.props.children)).join('\n');
const onScreen = (r: Renderer, tab: string) => r.root.findAll(n => n.props.testID === `demo-screen-${tab}`).length > 0;

async function render(): Promise<Renderer> {
  let renderer: Renderer | undefined;
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(<DemoApp />);
  });
  return renderer!;
}

async function pressId(r: Renderer, testID: string) {
  const node = r.root.find(n => n.props.testID === testID && typeof n.props.onPress === 'function');
  await ReactTestRenderer.act(async () => node.props.onPress());
}

async function pressLabel(r: Renderer, label: string | RegExp) {
  const node = r.root.findAll(
    n =>
      typeof n.props.onPress === 'function' &&
      typeof n.props.accessibilityLabel === 'string' &&
      (typeof label === 'string' ? n.props.accessibilityLabel === label : label.test(n.props.accessibilityLabel)),
  )[0];
  if (!node) throw new Error(`No pressable ${label}`);
  await ReactTestRenderer.act(async () => node.props.onPress());
}

async function back(): Promise<boolean> {
  let handled = false;
  await ReactTestRenderer.act(async () => {
    // Como Android: el último listener registrado primero.
    for (let i = backListeners.length - 1; i >= 0; i--) {
      if (backListeners[i]()) {
        handled = true;
        break;
      }
    }
  });
  return handled;
}

it('3 · «Reiniciar demo» pide confirmación y solo entonces llama a store.reset()', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  const reset = jest.spyOn(demoStore, 'reset');
  const r = await render();
  await pressId(r, 'demo-tab-orders');
  await pressId(r, 'demo-reset');
  expect(alert).toHaveBeenCalledWith('Reiniciar a demo?', expect.any(String), expect.any(Array));
  expect(reset).not.toHaveBeenCalled();
  const buttons = alert.mock.calls[0][2] as { text: string; onPress?: () => void }[];
  await ReactTestRenderer.act(async () => buttons.find(b => b.text === 'Reiniciar')!.onPress!());
  expect(reset).toHaveBeenCalledTimes(1);
  expect(onScreen(r, 'home')).toBe(true);
});

it('3 · al volver a primer plano recalcula el día sin reiniciar', async () => {
  const refresh = jest.spyOn(demoStore, 'refreshDay');
  const reset = jest.spyOn(demoStore, 'reset');
  await render();
  expect(appStateListeners.length).toBeGreaterThan(0);
  refresh.mockClear();
  await ReactTestRenderer.act(async () => appStateListeners.forEach(l => l('background')));
  expect(refresh).not.toHaveBeenCalled();
  await ReactTestRenderer.act(async () => appStateListeners.forEach(l => l('active')));
  expect(refresh).toHaveBeenCalledTimes(1);
  expect(reset).not.toHaveBeenCalled();
});

it('7 · «Ver meus pedidos» tras confirmar lleva a la pestaña Pedidos', async () => {
  const r = await render();
  await pressLabel(r, /^Suíte Standard com café da manhã/);
  await pressLabel(r, 'Reservar');
  await pressLabel(r, /^Confirmar · /);
  expect(allText(r)).toContain('Reserva confirmada');
  await pressLabel(r, 'Ver meus pedidos');
  expect(onScreen(r, 'orders')).toBe(true);
  expect(allText(r)).toContain('Meus pedidos');
  expect(demoStore.orders()).toHaveLength(1);
});

it('13 · selector PT/ES con área táctil de al menos 44 pt', async () => {
  const r = await render();
  for (const code of ['pt', 'es']) {
    const node = r.root.find(n => n.props.testID === `demo-language-${code}` && typeof n.props.onPress === 'function');
    const style = Object.assign({}, ...[node.props.style].flat(2).filter(Boolean));
    const slop = node.props.hitSlop ?? {};
    expect((style.minHeight ?? 0) + (slop.top ?? 0) + (slop.bottom ?? 0)).toBeGreaterThanOrEqual(44);
    expect((style.minWidth ?? 0) + (slop.left ?? 0) + (slop.right ?? 0)).toBeGreaterThanOrEqual(44);
  }
});

it('8 · atrás: paso anterior del alta, luego Painel, luego Início y, en Início, lo del sistema', async () => {
  const r = await render();
  expect(await back()).toBe(false);

  await pressId(r, 'demo-tab-business');
  await pressLabel(r, 'Cadastro');
  await ReactTestRenderer.act(async () => {
    r.root.find(n => n.props.accessibilityLabel === 'Nome do negócio' && n.props.onChangeText).props.onChangeText('Pousada Demo Sol');
  });
  await pressLabel(r, 'Pousadas');
  await pressLabel(r, 'Geribá');
  await pressLabel(r, 'Continuar');
  expect(allText(r)).toContain('Passo 2 de 4');

  expect(await back()).toBe(true);
  expect(allText(r)).toContain('Passo 1 de 4');
  expect(onScreen(r, 'business')).toBe(true);

  expect(await back()).toBe(true);
  expect(allText(r)).toContain('Minhas ofertas');
  expect(onScreen(r, 'business')).toBe(true);

  expect(await back()).toBe(true);
  expect(onScreen(r, 'home')).toBe(true);
  expect(await back()).toBe(false);

  await pressId(r, 'demo-tab-stories');
  expect(await back()).toBe(true);
  expect(onScreen(r, 'home')).toBe(true);
});
