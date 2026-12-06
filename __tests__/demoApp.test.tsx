// Variante «Búzios Flow DEMO»: la raíz renderiza con las pantallas del registro, cambia de pestaña e idioma, y la
// build de producción (index.js, App.tsx, src/screens) nunca importa src/demo.
import React from 'react';
import { Text } from 'react-native';
import ReactTestRenderer, { type ReactTestRenderer as Renderer } from 'react-test-renderer';
import { DemoApp } from '../src/demo/DemoApp';
import { DEMO_SCREENS, DEMO_TABS } from '../src/demo/screensRegistry';

// Sin módulo nativo, SafeAreaProvider no pinta nada: la biblioteca trae su propio doble para Jest.
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);

declare const __dirname: string;
const fs: {
  existsSync(path: string): boolean;
  readdirSync(path: string, options: { withFileTypes: true }): Array<{ name: string; isDirectory(): boolean }>;
  readFileSync(path: string, encoding: 'utf8'): string;
} = require('fs');

function texts(renderer: Renderer): string[] {
  return renderer.root.findAllByType(Text).map(node => {
    const children = node.props.children;
    return Array.isArray(children) ? children.join('') : String(children);
  });
}

async function press(renderer: Renderer, testID: string) {
  const target = renderer.root.find(node => node.props.testID === testID && typeof node.props.onPress === 'function');
  await ReactTestRenderer.act(async () => target.props.onPress());
}

async function render(): Promise<Renderer> {
  let renderer: Renderer | undefined;
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(<DemoApp />);
  });
  return renderer!;
}

it('registers one screen per tab', () => {
  expect(DEMO_TABS.map(tab => tab.id).sort()).toEqual(Object.keys(DEMO_SCREENS).sort());
  expect(DEMO_TABS.map(tab => tab.label.pt)).toEqual(['Início', 'Explorar', 'Stories', 'Pedidos', 'Negócio']);
});

it('renders the demo banner in Portuguese and switches tabs and language', async () => {
  const renderer = await render();
  expect(texts(renderer)).toContain('Búzios Flow · DEMO — dados fictícios, pagamento simulado');
  expect(renderer.root.findAll(node => node.props.testID === 'demo-screen-home').length).toBeGreaterThan(0);

  await press(renderer, 'demo-tab-business');
  expect(renderer.root.findAll(node => node.props.testID === 'demo-screen-business').length).toBeGreaterThan(0);
  expect(renderer.root.findAll(node => node.props.testID === 'demo-screen-home')).toHaveLength(0);
  expect(texts(renderer)).toContain('Búzios Flow para negócios');

  await press(renderer, 'demo-language-es');
  const spanish = texts(renderer);
  expect(spanish).toContain('Búzios Flow · DEMO — datos ficticios, pago simulado');
  expect(spanish).toContain('Búzios Flow para negocios');
  expect(spanish).toContain('Negocio');
  expect(spanish).toContain('Inicio');

  await press(renderer, 'demo-tab-orders');
  expect(texts(renderer)).toContain('Mis pedidos');
});

function sourceFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry =>
    entry.isDirectory()
      ? sourceFiles(`${dir}/${entry.name}`)
      : /\.(ts|tsx|js)$/.test(entry.name) ? [`${dir}/${entry.name}`] : [],
  );
}

it('keeps the production entry and screens free of src/demo imports', () => {
  const root = `${__dirname}/..`;
  const files = [`${root}/index.js`, `${root}/App.tsx`, ...sourceFiles(`${root}/src/screens`)];
  expect(files.length).toBeGreaterThan(5);
  const demoImport = /(from\s+|require\(\s*|import\(\s*)['"][^'"]*\/demo(\/[^'"]*)?['"]/;
  const offenders = files.filter(file => demoImport.test(fs.readFileSync(file, 'utf8')));
  expect(offenders).toEqual([]);
  // Y la entrada de la demo sigue registrando el mismo componente nativo que index.js.
  const demoEntry = fs.readFileSync(`${root}/index.demo.js`, 'utf8');
  expect(demoEntry).toMatch(/registerComponent\(appName, \(\) => DemoApp\)/);
  expect(fs.readFileSync(`${root}/index.js`, 'utf8')).toMatch(/registerComponent\(appName, \(\) => App\)/);
});
