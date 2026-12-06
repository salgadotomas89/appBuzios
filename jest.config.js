module.exports = {
  preset: '@react-native/jest-preset',
  setupFiles: ['<rootDir>/jest.setup.js'],
  setupFilesAfterEnv: ['<rootDir>/jest.afterEnv.js'],
  // @insforge/shared-schemas solo publica ESM (exports con la condición "import") y el SDK lo carga con
  // require(): Metro lo resuelve, Jest no. Se apunta a su entrada y Babel la transforma.
  moduleNameMapper: {
    '^@insforge/shared-schemas$': '<rootDir>/node_modules/@insforge/shared-schemas/dist/index.js',
  },
  // Los worktrees de agentes (.claude/worktrees) son copias del repositorio: sus pruebas no son de este árbol.
  testPathIgnorePatterns: ['/node_modules/', '<rootDir>/.claude/'],
  modulePathIgnorePatterns: ['<rootDir>/.claude/'],
  transformIgnorePatterns: ['node_modules/(?!((jest-)?react-native|@react-native(-community)?|@insforge)/)'],
};
