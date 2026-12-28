import {
  RUN_UNIT_ERRORS,
  type RunUnitAnswerDetails,
  type RunUnitChangedDetails,
  type RunUnitDTO,
} from '@tmt/shared';
import { conflict, unprocessable } from '../../common/errors/app.exception.js';

export const unitChanged = (unit: RunUnitDTO) =>
  conflict(RUN_UNIT_ERRORS.changed, 'The unit of this run was changed meanwhile', {
    unit,
  } satisfies RunUnitChangedDetails);

export const unitAnswerRequired = (details: RunUnitAnswerDetails) =>
  unprocessable(RUN_UNIT_ERRORS.answerRequired, 'The IDs of the unit need an answer', details);

export const unitSetDiffers = () =>
  unprocessable(RUN_UNIT_ERRORS.setDiffers, 'The chosen set does not have the IDs of the unit');
