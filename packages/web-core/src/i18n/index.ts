'use client';

import type { Locale } from '@cafeos/design-system';
import en, { type CommonMessages } from './en';
import ur from './ur';
import { createUseT, type DeepString } from './core';

export * from './core';
export type { CommonMessages } from './en';
export const commonMessages: Record<Locale, DeepString<CommonMessages>> = { en, ur };
/** Translations shared by every app: errors, sign-in, password reset, account. */
export const useT = createUseT(commonMessages);
