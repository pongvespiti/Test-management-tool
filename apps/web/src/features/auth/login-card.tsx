'use client';

import { Suspense } from 'react';
import { useT } from '@/lib/i18n';
import { AuthCard } from './auth-card';
import { LoginForm } from './login-form';

export function LoginCard() {
  const t = useT();
  return (
    <AuthCard
      title={t('Sign in')}
      subtitle={t('Use the account your administrator created for you.')}
    >
      <Suspense>
        <LoginForm />
      </Suspense>
    </AuthCard>
  );
}
