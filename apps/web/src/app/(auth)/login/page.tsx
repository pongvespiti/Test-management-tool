import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AuthCard } from '@/features/auth/auth-card';
import { LoginForm } from '@/features/auth/login-form';
import { useT } from '@/lib/i18n';

export const metadata: Metadata = { title: 'Sign in' };

export default function LoginPage() {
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
