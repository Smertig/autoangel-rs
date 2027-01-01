// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { KeysPanel } from '../KeysPanel';

afterEach(cleanup);

const toggle = () => screen.getByRole('button', { name: 'Keys' });

it('closes on Escape and on a press outside, but not inside', () => {
  render(<KeysPanel />);
  fireEvent.click(toggle());
  fireEvent.mouseDown(screen.getByLabelText('Key 1'));
  expect(screen.queryByLabelText('Key 1')).not.toBeNull();
  fireEvent.keyDown(document.body, { key: 'Escape' });
  expect(screen.queryByLabelText('Key 1')).toBeNull();

  fireEvent.click(toggle());
  fireEvent.mouseDown(document.body);
  expect(screen.queryByLabelText('Key 1')).toBeNull();
});

it('keeps custom keys while closed and resets them', () => {
  const onKeysChange = vi.fn();
  render(<KeysPanel onKeysChange={onKeysChange} />);
  fireEvent.click(toggle());
  fireEvent.change(screen.getByLabelText('Key 1'), { target: { value: '0x1' } });
  expect(onKeysChange).toHaveBeenLastCalledWith({
    key1: 1, key2: 0x59374231, guard1: 0xfdfdfeee, guard2: 0xf00dbeef,
  });

  fireEvent.click(toggle());
  fireEvent.click(toggle());
  expect(screen.getByLabelText<HTMLInputElement>('Key 1').value).toBe('0x1');
  fireEvent.click(screen.getByRole('button', { name: 'Reset to defaults' }));
  expect(onKeysChange).toHaveBeenLastCalledWith(null);
});
