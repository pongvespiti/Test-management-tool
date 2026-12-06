-- Fixing teams of a project (e.g. App, Firmware) with a lead; a defect may be sent to one team.
CREATE TABLE "defect_teams" (
    "id" SERIAL NOT NULL,
    "project_id" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "lead_id" INTEGER,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "defect_teams_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "defect_teams_project_id_name_key" ON "defect_teams"("project_id", "name");

ALTER TABLE "defect_teams" ADD CONSTRAINT "defect_teams_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "defect_teams" ADD CONSTRAINT "defect_teams_lead_id_fkey" FOREIGN KEY ("lead_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "defects" ADD COLUMN "fixing_team_id" INTEGER;
ALTER TABLE "defects" ADD CONSTRAINT "defects_fixing_team_id_fkey" FOREIGN KEY ("fixing_team_id") REFERENCES "defect_teams"("id") ON DELETE SET NULL ON UPDATE CASCADE;
CREATE INDEX "defects_fixing_team_id_idx" ON "defects"("fixing_team_id");
