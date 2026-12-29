import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

const realPromos = path.resolve('data/promos.json');

function excludeExampleWhenReal() {
  return {
    name: 'exclude-example-when-real',
    enforce: 'pre' as const,
    resolveId(source: string) {
      if (fs.existsSync(realPromos) && source.includes('promos.example.json')) {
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
