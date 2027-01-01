import { expect, it } from 'vitest';
import { buildTree } from '@shared/components/FileTree';
import type { PackageSlot } from '../../usePackageSlots';
import type { FileChange } from '../types';
import { editSlot } from '../useEditedPackages';

const fileList = ['a/x', 'a/y'];
const slot = { fileList, tree: buildTree(fileList), fileCount: 2 } as PackageSlot;
const content = new Blob();

it('lists added files and leaves deleted ones only in the tree', () => {
  const edited = editSlot(slot, new Map<string, FileChange>([
    ['a/new', { status: 'added', content }],
    ['a/x', { status: 'deleted' }],
  ]));
  expect(edited.fileList).toEqual(['a/y', 'a/new']);
  expect(edited.fileCount).toBe(2);
  expect(edited.tree.children.get('a')!.files.map((f) => f.name).sort()).toEqual(['new', 'x', 'y']);
});

it('keeps the slot when only contents change', () => {
  expect(editSlot(slot, new Map([['a/x', { status: 'modified', content }]]))).toBe(slot);
});
