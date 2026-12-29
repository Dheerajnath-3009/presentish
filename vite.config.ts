import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
export default defineConfig({ plugins: [preact()], base: './', build: { target: 'safari16', assetsInlineLimit: 0 } });
