import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['test/**/*.test.ts'],
    timeout: 60000, // 60 seconds for blockchain operations
    testTimeout: 30000,
    
    // Coverage configuration
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      include: ['src/**/*.ts'],
      exclude: ['test/**/*.ts']
    },
    
    // Reporter options
    reporters: ['verbose', 'junit'],
    
    // Output file for JUnit reporter
    outputFile: {
      junit: 'test-results.xml'
    }
  }
});
