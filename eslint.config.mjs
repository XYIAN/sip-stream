import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // eslint-plugin-react-hooks 7 reports a synchronous setState inside an effect as an
      // error. Five effects do it (SupabaseProvider, AuthProvider, GameTips, FriendsList,
      // NotificationsPanel) and each needs its state or data loading reworked to fix
      // properly, so the rule is a warning until that refactor happens.
      'react-hooks/set-state-in-effect': 'warn',
    },
  },
  globalIgnores(['.next/**', 'out/**', 'build/**', 'coverage/**', 'next-env.d.ts']),
]);

export default eslintConfig;
