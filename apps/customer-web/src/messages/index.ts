'use client';

import { createUseT, type DeepString } from '@cafeos/web-core/i18n';
import en, { type CustomerMessages } from './en';
import ur from './ur';

const messages: Record<'en' | 'ur', DeepString<CustomerMessages>> = { en, ur };

export const useAppT = createUseT(messages);
