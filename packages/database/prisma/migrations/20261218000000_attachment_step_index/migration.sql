-- Evidence can be tied to one step of a run case (null = the whole case).
ALTER TABLE "attachments" ADD COLUMN "step_index" INTEGER;
