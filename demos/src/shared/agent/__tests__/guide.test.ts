import guide from '../../../../public/llms.txt?raw';
import { expect, it } from 'vitest';
import { createMapsAgentTools, type MapsAgentPage } from '../../../maps/agent-tools';
import { createPckAgentTools, type PckAgentPage } from '../../../pck/agent-tools';
import { RELAY_PACKAGE } from '../connect';

it.each([
  ['PCK viewer', createPckAgentTools({ getEdits: () => ({}) } as unknown as PckAgentPage)],
  ['Maps', createMapsAgentTools({ mayEdit: () => true } as MapsAgentPage)],
])('describes the tools of the page: %s', (page, tools) => {
  const section = guide.split(`\n#### ${page}\n`)[1].split('\n#### ')[0];
  const described = [...section.matchAll(/^- `(\w+)`: /gm)].map(([, name]) => name);
  expect(described.sort()).toEqual(tools.map((tool) => tool.name).sort());
});

it('names the relay of the page', () => {
  const relays = guide.match(/@mcp-b\/webmcp-local-relay@[\d.]+/g)!;
  expect(new Set(relays)).toEqual(new Set([RELAY_PACKAGE]));
});
