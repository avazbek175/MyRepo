import { afterEach, describe, expect, it } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { i18n, getStoredLocale, setLocale, storeLocale, useT } from './index';
import en from './locales/en';
import ru from './locales/ru';
import uz from './locales/uz';

function Probe() {
  const { t, locale } = useT();
  return <p data-testid="probe">{`${locale}:${t('common.viewAll')}`}</p>;
}

afterEach(async () => {
  await act(async () => {
    await i18n.changeLanguage('uz');
  });
});

describe('localization', () => {
  it('switches uz -> en -> ru immediately without remounting', async () => {
    render(<Probe />);
    expect(screen.getByTestId('probe')).toHaveTextContent(`uz:${uz['common.viewAll']}`);

    await act(async () => {
      await i18n.changeLanguage('en');
    });
    expect(screen.getByTestId('probe')).toHaveTextContent(`en:${en['common.viewAll']}`);

    await act(async () => {
      await i18n.changeLanguage('ru');
    });
    expect(screen.getByTestId('probe')).toHaveTextContent(`ru:${ru['common.viewAll']}`);
  });

  it('persists the chosen locale across reloads', async () => {
    await act(async () => {
      await setLocale('ru');
    });
    expect(i18n.language).toBe('ru');
    expect(getStoredLocale()).toBe('ru');

    storeLocale('en');
    expect(getStoredLocale()).toBe('en');
  });

  it('falls back to Uzbek when a translation is missing', () => {
    const key = 'common.viewAll';
    const store = (i18n as unknown as { services: { resourceStore: { data: Record<string, { translation: Record<string, string> }> } } }).services.resourceStore.data;
    const originalRu = store.ru.translation[key];
    delete store.ru.translation[key];
    try {
      expect(i18n.t(key, { lng: 'ru' })).toBe(uz[key]);
    } finally {
      store.ru.translation[key] = originalRu;
    }
  });

  it('uses Uzbek as the configured fallback language', () => {
    expect(JSON.stringify(i18n.options.fallbackLng)).toContain('uz');
  });

  it('never throws for an unknown key', () => {
    expect(() => i18n.t('this.key.does.not.exist', { lng: 'ru' })).not.toThrow();
  });
});
