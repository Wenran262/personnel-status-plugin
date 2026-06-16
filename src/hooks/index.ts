import { useState, useEffect } from 'react';
import { dashboard } from '@lark-base-open/js-sdk';

export function useTheme() {
  const [theme, setTheme] = useState<'light' | 'dark'>('light');

  useEffect(() => {
    // Listen for theme changes from the SDK
    const unregister = dashboard.onThemeChange?.((t: any) => {
      setTheme(t?.theme || 'light');
    });
    return () => unregister?.();
  }, []);

  const bgColor = theme === 'dark' ? '#1e1e1e' : '#ffffff';
  const textColor = theme === 'dark' ? '#e0e0e0' : '#333333';

  return { theme, bgColor, textColor };
}

export interface IPluginConfig {
  unitFieldId?: string;
  unitFieldName?: string;
  nameFieldId?: string;
  nameFieldName?: string;
  statusFieldId?: string;
  statusFieldName?: string;
  customPrompt?: string;
  baseToken?: string;
  tableId?: string;
}

export function useConfig(callback: (config: IPluginConfig) => void) {
  useEffect(() => {
    const unregister = dashboard.onConfigChange((res: any) => {
      callback(res?.customConfig || {});
    });
    return () => unregister?.();
  }, [callback]);
}
