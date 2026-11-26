import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate } from 'react-router';
import { z } from 'zod';
import { Button, Field, Input, Spinner, toast, useMessages } from '@dinevo/ui';
import { useErrorText } from '../../lib/errors';
import { slugify } from '../../lib/format';
import { useValidationText } from '../../lib/validation';
import { AuthLayout, FormAlert } from '../auth/AuthLayout';
import { useActiveRestaurant } from './activeRestaurant';
import { useCreateRestaurant } from './api';
import { restaurantMessages } from './messages';

export const restaurantSchema = z.object({
  name: z.string().trim().min(2, 'tooShort').max(120, 'tooLong'),
  slug: z
    .string()
    .trim()
    .regex(/^[a-z0-9][a-z0-9-]{1,48}[a-z0-9]$/, 'invalidSlug'),
  phone: z
    .string()
    .trim()
    .regex(/^(\+?[0-9 ()-]{7,20})?$/, 'invalidPhone'),
  city: z.string().trim().max(80, 'tooLong'),
});
type Values = z.infer<typeof restaurantSchema>;

export function OnboardingPage() {
  const t = useMessages(restaurantMessages);
  const v = useValidationText();
  const errorText = useErrorText();
  const navigate = useNavigate();
  const create = useCreateRestaurant();
  const setRestaurantId = useActiveRestaurant((s) => s.setRestaurantId);
  const [slugTouched, setSlugTouched] = useState(false);
  const form = useForm<Values>({
    resolver: zodResolver(restaurantSchema),
    defaultValues: { name: '', slug: '', phone: '', city: '' },
  });
  const { errors } = form.formState;
  const slug = useWatch({ control: form.control, name: 'slug' });

  const onSubmit = async (values: Values) => {
    const restaurant = await create.mutateAsync(values);
    setRestaurantId(restaurant.id);
    toast.success(t.created);
    void navigate('/', { replace: true });
  };

  const nameField = form.register('name', {
    onChange: (event: { target: { value: string } }) => {
      if (!slugTouched) form.setValue('slug', slugify(event.target.value));
    },
  });

  return (
    <AuthLayout title={t.onboardingTitle} subtitle={t.onboardingSubtitle}>
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(e) =>
          void form.handleSubmit((values) => onSubmit(values).catch(() => undefined))(e)
        }
      >
        {create.error ? <FormAlert>{errorText(create.error)}</FormAlert> : null}
        <Field label={t.name} error={v(errors.name?.message)}>
          {(p) => <Input {...p} placeholder={t.namePlaceholder} {...nameField} />}
        </Field>
        <Field
          label={t.slug}
          error={v(errors.slug?.message)}
          hint={t.slugHint.replace('{slug}', slug || '…')}
        >
          {(p) => (
            <Input
              {...p}
              dir="ltr"
              {...form.register('slug', {
                onChange: () => {
                  setSlugTouched(true);
                },
              })}
            />
          )}
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={`${t.phone} ${t.optional}`} error={v(errors.phone?.message)}>
            {(p) => (
              <Input {...p} type="tel" dir="ltr" autoComplete="tel" {...form.register('phone')} />
            )}
          </Field>
          <Field label={`${t.city} ${t.optional}`} error={v(errors.city?.message)}>
            {(p) => <Input {...p} autoComplete="address-level2" {...form.register('city')} />}
          </Field>
        </div>
        <Button type="submit" variant="save" className="w-full" disabled={create.isPending}>
          {create.isPending ? <Spinner /> : null}
          {t.create}
        </Button>
      </form>
    </AuthLayout>
  );
}
