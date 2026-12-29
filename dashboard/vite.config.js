export default {
  base: './',
  // Hub checks XSRF headers on CORS requests, including module scripts and fonts.
  // Serve a single classic script, same-origin CSS and embedded fonts.
  plugins: [{
    name: 'hub-static-assets',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        return html
          .replace('<script type="module" crossorigin ', '<script defer ')
          .replace('<link rel="stylesheet" crossorigin ', '<link rel="stylesheet" ');
      }
    }
  }],
  build: {
    cssCodeSplit: false,
    rollupOptions: { output: { format: 'iife', inlineDynamicImports: true } },
    assetsInlineLimit: file => file.endsWith('.woff2') ? true : undefined,
    outDir: '../dsc10_tutor_jlab_backend/dashboard',
    emptyOutDir: true
  }
};
