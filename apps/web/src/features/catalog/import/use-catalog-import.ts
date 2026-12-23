'use client';

import type {
  CatalogChangedDetails,
  CatalogImportDetailDTO,
  CatalogImportPreviewDTO,
} from '@tmt/shared';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useLeaveGuard } from '@/hooks/use-leave-guard';
import { translateNow } from '@/lib/i18n';
import { storageGet, storageSet } from '@/lib/storage';
import { useAuth } from '@/providers/auth-provider';
import { previewCatalogImport, useConfirmCatalogImport } from '@/services/catalog-imports';
import { importChangedDetails, isImportRefused } from '../catalog-errors';
import {
  countAnswers,
  importDraftKey,
  NO_ANSWERS,
  parseImportDraft,
  serializeImportDraft,
  withAnswers,
  type AnswerList,
  type ImportAnswers,
  type ImportDraft,
} from './import-answers';
import {
  decisionsFor,
  dropStaleAnswers,
  keptDecisions,
  questionId,
  questionsOf,
} from './import-questions';

/** Answers given within this time go in one request. */
const RECHECK_DELAY_MS = 300;

/** Why the questions were gone through again. */
export interface ImportNotice {
  /** `file`: kept answers met a file. `changed`: somebody changed the catalog. */
  kind: 'file' | 'changed' | 'refused';
  /** Answers that no longer fit; null while the file is being checked. */
  dropped: number | null;
  changedBy?: Partial<CatalogChangedDetails>;
}

export interface ImportFailure {
  at: 'check' | 'confirm';
  error: unknown;
}

const NO_DRAFT: ImportDraft = { fileName: '', answers: NO_ANSWERS };

interface Checked {
  dto: CatalogImportPreviewDTO;
  /** The decisions this preview was made with, as text; null = it must be made anew. */
  sent: string | null;
}

/** The browser reads a chosen file again for every request, and refuses once Excel saved it. */
const copyOf = async (file: File): Promise<File> =>
  new File([await file.arrayBuffer()], file.name, { type: file.type });

/**
 * One import from the file to the confirmed result. Nothing is saved before `confirm`: the answers
 * are kept in this browser, and every change of them asks the server for a new preview.
 */
export function useCatalogImport() {
  const storageKey = importDraftKey(useAuth().user?.id ?? 0);
  const [draft, setDraft] = useState<ImportDraft>(
    () => parseImportDraft(storageGet(storageKey)) ?? NO_DRAFT,
  );
  const { answers } = draft;
  const [file, setFile] = useState<File | null>(null);
  const [checked, setChecked] = useState<Checked | null>(null);
  const [checking, setChecking] = useState(false);
  const [failure, setFailure] = useState<ImportFailure | null>(null);
  const [notice, setNotice] = useState<ImportNotice | null>(null);
  const [done, setDone] = useState<CatalogImportDetailDTO | null>(null);
  const confirmation = useConfirmCatalogImport();
  /** Of the newest request; an answer to an older one is ignored. */
  const turn = useRef(0);
  /** Set while the answers are gone through again; counts those that do not fit. */
  const settling = useRef<ImportNotice | null>(null);
  /** At once, unlike `isPending`: a double click sends one request. */
  const sending = useRef(false);

  const preview = checked?.dto ?? null;
  const decisions = useMemo(
    () => (preview ? decisionsFor(answers, preview) : {}),
    [answers, preview],
  );
  const wanted = JSON.stringify(decisions);
  const current = checked !== null && checked.sent === wanted;
  const questions = useMemo(
    () => (preview ? questionsOf(answers, preview) : { asked: [], open: new Set<string>() }),
    [answers, preview],
  );
  /** Without an answer, or with one the server refuses. */
  const open = new Set(questions.open);
  if (current) for (const p of preview!.problems) open.add(questionId(p.list, p.key));

  useLeaveGuard(file !== null && done === null && countAnswers(answers) > 0, {
    message: translateNow(
      'The import is not finished. This browser keeps your choices, but not the file: choose the file again to go on.',
    ),
  });

  const keep = (next: ImportAnswers, fileName = file?.name ?? draft.fileName) => {
    setDraft({ fileName, answers: next });
    storageSet(storageKey, serializeImportDraft({ fileName, answers: next }));
  };

  const applyPreview = (dto: CatalogImportPreviewDTO, sent: string) => {
    if (checked && checked.dto.fingerprint !== dto.fingerprint)
      settling.current ??= { kind: 'changed', dropped: null };
    const reason = settling.current;
    if (reason) {
      const { answers: fitting, dropped } = dropStaleAnswers(answers, dto);
      reason.dropped = (reason.dropped ?? 0) + dropped;
      if (dropped > 0) keep(fitting);
      // An answer that is gone can change the other questions: go on until nothing moves.
      if (JSON.stringify(decisionsFor(fitting, dto)) === sent) {
        settling.current = null;
        setNotice(reason.kind === 'file' && reason.dropped === 0 ? null : { ...reason });
      }
    }
    setChecked({ dto, sent });
  };

  const check = async (input: File, body: typeof decisions) => {
    turn.current += 1;
    const mine = turn.current;
    setChecking(true);
    setFailure(null);
    try {
      const dto = await previewCatalogImport({ file: input, decisions: body });
      if (mine === turn.current) latest.current.applyPreview(dto, JSON.stringify(body));
    } catch (error) {
      if (mine === turn.current) setFailure({ at: 'check', error });
    } finally {
      if (mine === turn.current) setChecking(false);
    }
  };

  const recheck = () => file && void check(file, checked ? decisions : keptDecisions(answers));

  /** For a request that comes back, and for the timer: with the answers given meanwhile. */
  const latest = useRef({ applyPreview, recheck });
  useEffect(() => {
    latest.current = { applyPreview, recheck };
  });
  useEffect(() => {
    if (file === null || checked === null || current || done !== null) return;
    const timer = window.setTimeout(() => latest.current.recheck(), RECHECK_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [file, checked, current, wanted, done]);

  const choose = async (picked: File) => {
    setFailure(null);
    setNotice(null);
    setChecking(true);
    try {
      const copy = await copyOf(picked);
      setFile(copy);
      settling.current = { kind: 'file', dropped: null };
      if (countAnswers(answers) > 0) keep(answers, copy.name);
      await check(copy, keptDecisions(answers));
    } catch (error) {
      setChecking(false);
      setFailure({ at: 'check', error });
    }
  };

  /** Back to Upload; the answers stay for the next file. */
  const chooseAnother = () => {
    turn.current += 1;
    settling.current = null;
    setFile(null);
    setChecked(null);
    setChecking(false);
    setFailure(null);
    setNotice(null);
    setDone(null);
  };

  const canConfirm =
    current && !checking && open.size === 0 && preview!.problems.length === 0 && done === null;

  const confirm = async () => {
    if (sending.current || !canConfirm || file === null || preview === null) return;
    sending.current = true;
    setFailure(null);
    try {
      const { fingerprint } = preview;
      setDone(await confirmation.mutateAsync({ file, decisions, fingerprint }));
      keep(NO_ANSWERS);
      setNotice(null);
    } catch (error) {
      const changedBy = importChangedDetails(error);
      if (changedBy || isImportRefused(error)) {
        const why: ImportNotice = changedBy
          ? { kind: 'changed', dropped: null, changedBy }
          : { kind: 'refused', dropped: null };
        settling.current = why;
        setNotice({ ...why });
        // What the person saw is old: the effect above asks for a new preview.
        setChecked({ dto: preview, sent: null });
      } else {
        setFailure({ at: 'confirm', error });
      }
    } finally {
      sending.current = false;
    }
  };

  return {
    file,
    preview,
    done,
    notice,
    failure,
    answers,
    /** Kept from an earlier visit, while no file is chosen. */
    keptDraft: file === null && done === null && countAnswers(answers) > 0 ? draft : null,
    choiceCount: countAnswers(answers),
    checking,
    confirming: confirmation.isPending,
    /** False while the preview does not show the last answers yet. */
    current: current && !checking,
    canConfirm,
    asked: questions.asked,
    open,
    choose: (picked: File) => void choose(picked),
    chooseAnother,
    retry: recheck,
    confirm: () => void confirm(),
    /** Gives answers of one list; null takes one back. */
    answer: <L extends AnswerList>(
      list: L,
      changes: Readonly<Record<string, ImportAnswers[L][string] | null>>,
    ) => {
      if (!sending.current) keep(withAnswers(answers, list, changes));
    },
    /** Forgets every answer. */
    discard: () => keep(NO_ANSWERS),
  };
}

export type CatalogImportWork = ReturnType<typeof useCatalogImport>;
