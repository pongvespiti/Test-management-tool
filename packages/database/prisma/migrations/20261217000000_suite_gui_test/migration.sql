-- Suite "GUI test" switch (PENDING C17): a GUI-test suite keeps the older case panel on the Test run
-- page; every other suite gets the normal view. Existing suites start as not GUI test.
ALTER TABLE "suites" ADD COLUMN "is_gui_test" BOOLEAN NOT NULL DEFAULT false;
