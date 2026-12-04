import React from 'react';
import { Text, TextInput } from 'react-native';
import ReactTestRenderer, { type ReactTestInstance } from 'react-test-renderer';
import { AccountDeletion } from '../src/components/AccountDeletion';
import { LegalLinks } from '../src/components/LegalLinks';

function pressable(root: ReactTestInstance, label: string) {
  const text = root.findAllByType(Text).find(node => node.props.children === label);
  if (!text) throw new Error(`Text not found: ${label}`);
  let parent = text.parent;
  while (parent && typeof parent.props.onPress !== 'function') parent = parent.parent;
  return parent!;
}

test('account deletion is folded, needs the exact word and sends it upper-cased', async () => {
  const onDelete = jest.fn();
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(<AccountDeletion language="pt" busy={false} onDelete={onDelete} />);
  });
  const root = renderer.root;
  expect(root.findAllByType(TextInput)).toHaveLength(0);
  await ReactTestRenderer.act(async () => pressable(root, 'Excluir minha conta').props.onPress());

  expect(pressable(root, 'Excluir definitivamente').props.disabled).toBe(true);
  await ReactTestRenderer.act(async () => root.findByType(TextInput).props.onChangeText('excluí'));
  expect(pressable(root, 'Excluir definitivamente').props.disabled).toBe(true);
  await ReactTestRenderer.act(async () => root.findByType(TextInput).props.onChangeText(' excluir '));
  await ReactTestRenderer.act(async () => pressable(root, 'Excluir definitivamente').props.onPress());
  expect(onDelete).toHaveBeenCalledWith('EXCLUIR');

  await ReactTestRenderer.act(async () => pressable(root, 'Cancelar').props.onPress());
  expect(root.findAllByType(TextInput)).toHaveLength(0);
});

test('legal links stay hidden until the published URLs are configured', async () => {
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(<LegalLinks language="es" consent />);
  });
  expect(renderer.toJSON()).toBeNull();
});
