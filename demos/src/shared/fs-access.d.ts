// Ambient declarations for the File System Access API surface that TypeScript's
// lib.dom.d.ts hasn't fully landed yet. Only what we actually call.
//
// Spec: https://wicg.github.io/file-system-access/

interface FileSystemHandlePermissionDescriptor {
  mode?: 'read' | 'readwrite';
}

type PermissionState = 'granted' | 'denied' | 'prompt';

interface FileSystemHandle {
  queryPermission?(descriptor?: FileSystemHandlePermissionDescriptor): Promise<PermissionState>;
  requestPermission?(descriptor?: FileSystemHandlePermissionDescriptor): Promise<PermissionState>;
}

interface DataTransferItem {
  /** Chromium-only. Returns null for items that aren't files. */
  getAsFileSystemHandle?(): Promise<FileSystemHandle | null>;
}

interface OpenFilePickerOptions {
  multiple?: boolean;
  excludeAcceptAllOption?: boolean;
  types?: Array<{
    description?: string;
    accept: Record<string, string[]>;
  }>;
}

interface DirectoryPickerOptions {
  /** The browser opens the picker where the last one with this id was used. */
  id?: string;
  mode?: 'read' | 'readwrite';
  /** The picker opens in the folder of this file. */
  startIn?: FileSystemFileHandle;
}

interface FileSystemFileHandle {
  /** Rename the file; one that already has this name is replaced. */
  move(name: string): Promise<void>;
}

interface FileSystemDirectoryHandle {
  keys(): AsyncIterableIterator<string>;
  values(): AsyncIterableIterator<FileSystemFileHandle | FileSystemDirectoryHandle>;
}

interface Window {
  showDirectoryPicker?(options?: DirectoryPickerOptions): Promise<FileSystemDirectoryHandle>;
  showOpenFilePicker?(options?: OpenFilePickerOptions): Promise<FileSystemFileHandle[]>;
}
