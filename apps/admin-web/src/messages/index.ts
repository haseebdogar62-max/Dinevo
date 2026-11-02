'use client';

import { createUseT, type DeepString } from '@cafeos/web-core/i18n';
import en, { type AdminMessages } from './en';
import ur from './ur';

const messages: Record<'en' | 'ur', DeepString<AdminMessages>> = { en, ur };

/** Translations for this app's own pages. Shared sign-in, account and error texts come from web-core. */
export const useAppT = createUseT(messages);
