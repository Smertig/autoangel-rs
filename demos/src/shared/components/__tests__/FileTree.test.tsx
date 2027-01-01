// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { buildTree, FileTree } from '../FileTree';

// jsdom has neither of them.
vi.stubGlobal('CSS', { escape: (s: string) => s });
Element.prototype.scrollIntoView = () => {};

it('reveals a file selected outside the tree', () => {
  const root = buildTree(['models/npcs/lion/lion.ecm', 'models/npcs/wolf.ecm', 'models/sword.ecm', 'readme.txt']);
  const tree = (selectedPath: string | null) => (
    <FileTree root={root} selectedPath={selectedPath} filterText="" onSelectFile={() => {}} />
  );
  const { rerender } = render(tree(null));
  expect(screen.queryByText('lion.ecm')).toBeNull();
  rerender(tree('models/npcs/lion/lion.ecm'));
  expect(screen.getByText('lion.ecm')).toBeTruthy();
});
