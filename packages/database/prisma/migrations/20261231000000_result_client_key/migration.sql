-- Safe saving of results: a key per save, so a retry after a lost answer adds no second entry.
ALTER TABLE "run_case_results" ADD COLUMN "client_key" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "run_case_results_client_key_key" ON "run_case_results"("client_key");
