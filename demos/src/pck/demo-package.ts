import url from '../../../test_data/packages/models_carnivore_plant.pck?url';
import type { DemoFile } from '@shared/util/demo-file';

export const DEMO_PACKAGE: DemoFile = { url, name: 'demo_models.pck' };

/** Whether a file of a saved session is the sample: unlike real files, it has no date. */
export function isDemoPackage(fileId: string): boolean {
  return fileId.startsWith(`${DEMO_PACKAGE.name}|`) && fileId.endsWith('|0');
}

/** The model that is opened with the sample. */
export const DEMO_MODEL = 'models\\npcs\\怪物\\11木元素\\花苞食人花\\b身高\\利齿绿萼.ecm';
