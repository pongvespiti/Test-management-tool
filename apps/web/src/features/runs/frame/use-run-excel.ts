'use client';

import type { RunDTO } from '@tmt/shared';
import { useState } from 'react';
import { notifyError } from '@/lib/notify';
import { useProject } from '@/providers/project-provider';
import { downloadRunReport } from '@/services/automation';

/** The Excel report of a run, and whether it is on its way. */
export function useRunExcel(run: RunDTO) {
  const { projectId } = useProject();
  const [downloading, setDownloading] = useState(false);
  const download = async () => {
    setDownloading(true);
    try {
      await downloadRunReport(projectId, run);
    } catch (err) {
      notifyError(err, 'Could not download the Excel report');
    } finally {
      setDownloading(false);
    }
  };
  return { downloading, download };
}
