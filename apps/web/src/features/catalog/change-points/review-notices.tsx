'use client';

import type { CatalogSetDetailDTO } from '@tmt/shared';
import { TriangleAlert } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { useT } from '@/lib/i18n';
import { ChangedNotice } from '../changed-notice';
import { NOTICE_FOCUS } from '../focus-notice';
import { isCorrectedAway } from './review-form';
import { lookAgainTexts, setDifferences } from './review-texts';
import type { Review } from './use-review';

/** What the server or a second look has to say about the list. */
export function ReviewNotices({
  review,
  seen,
  now,
}: {
  review: Review;
  seen: CatalogSetDetailDTO;
  now: CatalogSetDetailDTO | undefined;
}) {
  const t = useT();
  const { conflict, look } = review;
  if (review.cannotApply && now && isCorrectedAway(now))
    return (
      <WarningNotice
        title={t('The IDs of this set were corrected')}
        text={t(
          'No class has this set any more, so nothing can be saved in it. Your change points are still here. Copy what you need, then close this and open the class again.',
        )}
      />
    );
  if (review.cannotApply)
    return (
      <WarningNotice
        title={t('The set is Final now')}
        text={t(
          'Its change points were not reviewed, so there is no list to add yours to. Your change points are still here. Copy what you need, then change the set back to Develop first.',
        )}
      />
    );
  if (conflict)
    return (
      <ChangedNotice
        details={conflict}
        newValues={now ? setDifferences(seen, now, t) : null}
        busy={review.saving}
        onApply={review.applyMine}
      />
    );
  if (!look) return null;
  const { title, text } = lookAgainTexts(t)[look];
  return <WarningNotice title={title} text={text} />;
}

export function WarningNotice({ title, text }: { title: string; text: string }) {
  return (
    <Alert variant="warning" {...NOTICE_FOCUS} className="outline-none">
      <TriangleAlert />
      <AlertTitle className="line-clamp-none">{title}</AlertTitle>
      <AlertDescription>{text}</AlertDescription>
    </Alert>
  );
}
