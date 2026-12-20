import type { Preview } from '@storybook/react-vite';
import { LanguageContext } from '../src/i18n/language';
import '../src/index.css';
import '../src/design-system/tokens.css';

const preview: Preview = {
  globalTypes: {
    language: { toolbar: { title: 'Language', items: ['en', 'hi'] } },
    theme: { toolbar: { title: 'Theme', items: ['light', 'dark'] } },
  },
  initialGlobals: { language: 'en', theme: 'light' },
  decorators: [
    (Story, { globals }) => (
      <LanguageContext.Provider value={{ language: globals.language, setLanguage: () => {} }}>
        <div className={globals.theme}>
          <div className="marketplace p-6" lang={globals.language}>
            <Story />
          </div>
        </div>
      </LanguageContext.Provider>
    ),
  ],
};
export default preview;
