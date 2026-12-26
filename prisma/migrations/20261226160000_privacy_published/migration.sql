-- AlterTable
ALTER TABLE "LegalSettings" ADD COLUMN     "privacyPublished" BOOLEAN NOT NULL DEFAULT false;


-- Hand-added: until now one switch published both pages, so keep a policy
-- that is already public online.
UPDATE "LegalSettings" SET "privacyPublished" = "published";
