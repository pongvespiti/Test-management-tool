-- People of a fixing team (a person may be in several teams). Every current lead becomes a member.
CREATE TABLE "defect_team_members" (
    "team_id" INTEGER NOT NULL,
    "user_id" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "defect_team_members_pkey" PRIMARY KEY ("team_id", "user_id")
);

CREATE INDEX "defect_team_members_user_id_idx" ON "defect_team_members"("user_id");

ALTER TABLE "defect_team_members" ADD CONSTRAINT "defect_team_members_team_id_fkey" FOREIGN KEY ("team_id") REFERENCES "defect_teams"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "defect_team_members" ADD CONSTRAINT "defect_team_members_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

INSERT INTO "defect_team_members" ("team_id", "user_id")
SELECT "id", "lead_id" FROM "defect_teams" WHERE "lead_id" IS NOT NULL;
