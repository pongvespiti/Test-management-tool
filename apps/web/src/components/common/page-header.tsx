'use client';

import Link from 'next/link';
import { Fragment, type ReactNode } from 'react';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import { PageHelp } from '@/components/common/page-help';
import type { HelpKey } from '@/components/common/page-help-content';
import { useT } from '@/lib/i18n';

export interface Crumb {
  label: ReactNode;
  href?: string;
}

interface PageHeaderProps {
  title: ReactNode;
  /** Small line above the title (e.g. doc no., project name). */
  eyebrow?: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  breadcrumbs?: Crumb[];
  /** Badges next to the eyebrow. */
  badges?: ReactNode;
  /** Short muted text beside the title, e.g. "2 in progress". */
  meta?: ReactNode;
  /** Adds the ⓘ with this page's help next to the title. */
  help?: HelpKey;
}

export function PageHeader({
  title,
  eyebrow,
  subtitle,
  actions,
  breadcrumbs,
  badges,
  meta,
  help,
}: PageHeaderProps) {
  const t = useT();
  return (
    <header className="mb-6 flex flex-col gap-3">
      {breadcrumbs && breadcrumbs.length > 0 && (
        <Breadcrumb>
          <BreadcrumbList>
            {breadcrumbs.map((c, i) => (
              <Fragment key={i}>
                {i > 0 && <BreadcrumbSeparator />}
                <BreadcrumbItem>
                  {c.href ? (
                    <BreadcrumbLink asChild>
                      <Link href={c.href}>
                        {typeof c.label === 'string' ? t(c.label) : c.label}
                      </Link>
                    </BreadcrumbLink>
                  ) : (
                    <BreadcrumbPage>
                      {typeof c.label === 'string' ? t(c.label) : c.label}
                    </BreadcrumbPage>
                  )}
                </BreadcrumbItem>
              </Fragment>
            ))}
          </BreadcrumbList>
        </Breadcrumb>
      )}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1">
          {(eyebrow || badges) && (
            <div className="flex flex-wrap items-center gap-2.5">
              {eyebrow && (
                <span className="text-sm font-medium text-muted-foreground">{eyebrow}</span>
              )}
              {badges}
            </div>
          )}
          <div className="flex items-center gap-1.5">
            <h1 className="text-2xl leading-8 font-semibold [overflow-wrap:anywhere]">
              {typeof title === 'string' ? t(title) : title}
            </h1>
            {help && <PageHelp helpKey={help} />}
            {meta && <span className="ml-1.5 text-sm text-muted-foreground">{meta}</span>}
          </div>
          {subtitle && (
            <p className="text-sm text-muted-foreground">
              {typeof subtitle === 'string' ? t(subtitle) : subtitle}
            </p>
          )}
        </div>
        {actions && (
          <div className="flex max-w-full min-w-0 flex-wrap items-center gap-2.5">{actions}</div>
        )}
      </div>
    </header>
  );
}
