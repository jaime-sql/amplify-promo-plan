import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

const realPromos = path.resolve('data/promos.json');

function excludeExampleWhenReal() {
  let exclude = false;
  return {
    name: 'exclude-example-when-real',
    enforce: 'pre' as const,
    configResolved(config: { command: string }) {
      exclude = config.command === 'build' && fs.existsSync(realPromos);
    },
    resolveId(source: string) {
      if (exclude && source.includes('promos.example.json')) {
        return '\0excluded-example-promos';
      }
      return null;
    },
    load(id: string) {
      if (id === '\0excluded-example-promos') {
        return 'export default { example: true, promos: [] };';
      }
      return null;
    },
  };
}

export default defineConfig({
  plugins: [excludeExampleWhenReal(), react()],
  server: {
    fs: {
      allow: ['.'],
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
